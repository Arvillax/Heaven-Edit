'use strict';
/**
 * Talks to Claude Code from the panel: one `claude -p` process per turn, prompt
 * on stdin, `--output-format stream-json` parsed into small UI events, and
 * `--resume <sessionId>` so every turn continues the same conversation.
 * Uses the user's existing Claude Code login, skills, agents and MCP servers.
 */
const pathModule = require('path');

// No interpreters, find -exec, npx or agents here: any of them could run anything (or spend credits)
// without the user seeing the Allow card.
const DEFAULT_ALLOWED_TOOLS = [
  'mcp__premiere-pro',
  'Read',
  'Glob',
  'Grep',
  'Edit',
  'Write',
  'Skill',
  'TodoWrite',
  'Bash(ffmpeg:*)',
  'Bash(ffprobe:*)',
  'Bash(higgsfield generate cost:*)',
  'Bash(ls:*)',
  'Bash(cat:*)',
  'Bash(mkdir:*)',
];

function systemPrompt(opts) {
  const lines = [
    'You are running inside the Heaven Edit panel in Adobe Premiere Pro. Act as the heaven-edit director: load the heaven-edit skill and follow it.',
  ];
  if (opts.root) lines.push('Project root: ' + opts.root + '.');
  if (opts.hasBrief) {
    lines.push('Read .heaven-edit/brief.md first: it is the project description the user keeps in the panel (client, style, platform, script, brand, music). It wins over guessing them.');
  } else {
    lines.push('There is no project brief yet; when you need client, style or platform, ask the user to fill the Proyecto tab of the panel.');
  }
  lines.push(
    'The user only sees your text, not tool output: keep replies short and in the user\'s language.',
    'When you need a decision or an approval, ask ONE question and put the choices as a numbered list (1. ..., 2. ...); the panel turns them into buttons.',
    'Tools that are not pre-approved are denied. If you need one, say which and why in one line; the panel shows the user an Allow button and you will be asked to retry.',
    'Sequence markers whose name starts with "HE:" were added from the panel Feedback tab: they are user instructions for Sync and learn.'
  );
  return lines.join('\n');
}

function buildArgs(opts) {
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages'];
  if (opts.systemPrompt) args.push('--append-system-prompt', opts.systemPrompt);
  if (opts.allowedTools && opts.allowedTools.length) args.push('--allowedTools', opts.allowedTools.join(','));
  if (opts.permissionMode && opts.permissionMode !== 'default') args.push('--permission-mode', opts.permissionMode);
  if (opts.model) args.push('--model', opts.model);
  if (opts.sessionId) args.push('--resume', opts.sessionId);
  return args;
}

/** Locates the Claude Code CLI without needing a shell (claude.cmd cannot be spawned shell-less). */
function findCli(opts) {
  opts = opts || {};
  const env = opts.env || process.env;
  const fs = require('fs');
  const exists = opts.exists || ((p) => fs.existsSync(p));
  const platform = opts.platform || process.platform;
  const j = (...parts) => parts.join('/').replace(/\\/g, '/').replace(/\/+/g, '/');
  const home = env.USERPROFILE || env.HOME || '';
  if (platform === 'win32') {
    const cli = j(env.APPDATA || '', 'npm/node_modules/@anthropic-ai/claude-code/cli.js');
    const nodeCandidates = [j(env.ProgramFiles || 'C:/Program Files', 'nodejs/node.exe'), j(env.LOCALAPPDATA || '', 'Programs/nodejs/node.exe')];
    const node = nodeCandidates.find(exists);
    if (exists(cli) && node) return { command: node, args: [cli] };
    const native = [j(home, '.local/bin/claude.exe'), j(env.LOCALAPPDATA || '', 'Programs/claude/claude.exe')].find(exists);
    if (native) return { command: native, args: [] };
    return null;
  }
  const candidates = [j(home, '.local/bin/claude'), '/usr/local/bin/claude', '/opt/homebrew/bin/claude'];
  const found = candidates.find(exists);
  return found ? { command: found, args: [] } : null;
}

function shorten(text, n) {
  text = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  return text.length > n ? text.slice(0, n - 1) + '…' : text;
}

function toolSummary(name, input) {
  input = input || {};
  if (name === 'mcp__premiere-pro__invoke_tool') return 'Premiere · ' + (input.name || input.tool || 'tool');
  if (/^mcp__premiere-pro__/.test(name)) return 'Premiere · ' + name.replace('mcp__premiere-pro__', '');
  if (name === 'Bash') return 'Bash · ' + shorten(input.description || input.command, 70);
  if (name === 'Read' || name === 'Write' || name === 'Edit') return name + ' · ' + pathModule.basename(String(input.file_path || ''));
  if (name === 'Agent' || name === 'Task') return 'Agente · ' + shorten(input.description || input.subagent_type, 60);
  if (name === 'Skill') return 'Skill · ' + (input.skill || '');
  if (/^mcp__/.test(name)) return name.split('__').slice(1).join(' · ');
  return name;
}

/** Allow-list entry for a denied tool: Bash is narrowed to its command prefix. */
function permissionRule(tool, input) {
  if (tool !== 'Bash') return tool;
  const tokens = String((input && input.command) || '').trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return 'Bash';
  const kept = [tokens[0]];
  for (let i = 1; i < tokens.length && kept.length < 3; i++) {
    const t = tokens[i];
    if (/^-{1,2}[A-Za-z][\w-]*$/.test(t)) {
      kept.push(t);
      break;
    }
    if (/^[a-z][a-z0-9_-]*$/.test(t)) kept.push(t);
    else break;
  }
  return 'Bash(' + kept.join(' ') + ':*)';
}

/** Plain explanation of what allowing a rule grants; shown on the permission card. */
function ruleScope(rule) {
  const bash = /^Bash[(](.*):[*][)]$/.exec(rule);
  const what = bash ? 'cualquier comando que empiece con "' + bash[1] + '"' : 'todos los usos de ' + rule;
  return 'Permitir habilita ' + what + ', en todos los proyectos, hasta que lo quites en Estado.';
}

function toolResultPreview(content) {
  if (typeof content === 'string') return shorten(content, 160);
  if (Array.isArray(content)) return shorten(content.map((c) => (c && c.text) || '').join(' '), 160);
  return '';
}

const AUTH_ERROR = /authentication_error|OAuth access token has expired|Invalid API key|Please run \/login|not logged in/i;

function createStreamParser(onEvent) {
  let buffer = '';
  let streamedText = false;

  function handle(obj) {
    switch (obj.type) {
      case 'system':
        if (obj.subtype === 'init') onEvent({ kind: 'session', sessionId: obj.session_id, model: obj.model || '' });
        return;
      case 'stream_event': {
        const ev = obj.event || {};
        if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta' && ev.delta.text) {
          streamedText = true;
          onEvent({ kind: 'delta', text: ev.delta.text });
        }
        return;
      }
      case 'assistant': {
        const content = (obj.message && obj.message.content) || [];
        const text = content.filter((c) => c.type === 'text').map((c) => c.text).join('');
        if (text) onEvent({ kind: 'assistantText', text, streamed: streamedText });
        streamedText = false;
        for (const c of content) {
          if (c.type === 'tool_use') onEvent({ kind: 'tool', id: c.id, name: c.name, input: c.input, summary: toolSummary(c.name, c.input) });
        }
        return;
      }
      case 'user': {
        const content = (obj.message && obj.message.content) || [];
        if (!Array.isArray(content)) return;
        for (const c of content) {
          if (c.type === 'tool_result') onEvent({ kind: 'toolResult', id: c.tool_use_id, isError: !!c.is_error, preview: toolResultPreview(c.content) });
        }
        return;
      }
      case 'result': {
        const text = typeof obj.result === 'string' ? obj.result : '';
        const ok = !obj.is_error && obj.subtype === 'success';
        const denials = (obj.permission_denials || []).map((d) => ({ tool: d.tool_name, input: d.tool_input, rule: permissionRule(d.tool_name, d.tool_input) }));
        onEvent({
          kind: 'result',
          ok,
          text,
          sessionId: obj.session_id,
          costUsd: typeof obj.total_cost_usd === 'number' ? obj.total_cost_usd : null,
          durationMs: obj.duration_ms || null,
          subtype: obj.subtype,
          authError: !ok && AUTH_ERROR.test(text),
          denials,
        });
        return;
      }
      default:
        return;
    }
  }

  function line(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch (e) {
      onEvent({ kind: 'log', text: trimmed });
      return;
    }
    handle(obj);
  }

  return {
    push(chunk) {
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        line(buffer.slice(0, idx));
        buffer = buffer.slice(idx + 1);
      }
    },
    end() {
      if (buffer) line(buffer);
      buffer = '';
    },
  };
}

/** Finds an approval question and numbered choices at the end of a reply. */
function extractReplies(text) {
  const t = String(text || '').trim();
  if (!t) return { question: false, options: [] };
  const lines = t.split(/\r?\n/);
  const options = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = /^\s*(\d{1,2})[.)]\s+(.+?)\s*$/.exec(lines[i]);
    if (m) {
      options.unshift({ reply: m[1], label: m[2].replace(/\*\*/g, '') });
      continue;
    }
    if (!lines[i].trim() && options.length) continue;
    break;
  }
  const question = /\?/.test(lines.slice(-Math.max(3, options.length + 3)).join('\n'));
  return { question: question || options.length > 0, options: options.length >= 2 ? options : [] };
}

/** Runs one turn. Returns {done: Promise<exitCode|null>, kill()}. */
function runTurn(opts) {
  const spawn = opts.spawn || require('child_process').spawn;
  const args = opts.cli.args.concat(
    buildArgs({ sessionId: opts.sessionId, systemPrompt: opts.systemPrompt, allowedTools: opts.allowedTools, permissionMode: opts.permissionMode, model: opts.model })
  );
  const onEvent = opts.onEvent || function () {};
  const parser = createStreamParser(onEvent);
  const child = spawn(opts.cli.command, args, {
    cwd: opts.cwd,
    shell: false,
    windowsHide: true,
    env: Object.assign({}, process.env, opts.env || {}),
  });
  let stderr = '';
  const done = new Promise((resolve) => {
    child.stdout.on('data', (d) => parser.push(d.toString('utf8')));
    child.stderr.on('data', (d) => {
      stderr += d.toString('utf8');
      if (stderr.length > 20000) stderr = stderr.slice(-20000);
    });
    child.on('error', (err) => {
      onEvent({ kind: 'error', text: err.message });
      resolve(null);
    });
    child.on('close', (code) => {
      parser.end();
      if (code && stderr.trim()) onEvent({ kind: 'error', text: shorten(stderr, 600) });
      resolve(code);
    });
  });
  child.stdin.write(opts.prompt);
  child.stdin.end();
  return {
    done,
    kill() {
      try {
        child.kill();
      } catch (e) {
        /* already exited */
      }
    },
  };
}

module.exports = {
  DEFAULT_ALLOWED_TOOLS,
  systemPrompt,
  buildArgs,
  findCli,
  toolSummary,
  permissionRule,
  ruleScope,
  createStreamParser,
  extractReplies,
  runTurn,
};
