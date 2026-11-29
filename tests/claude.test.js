'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const claude = require('../panel/js/core/claude');

const fixture = (name) => fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');

function parseAll(text, chunkSize) {
  const events = [];
  const parser = claude.createStreamParser((e) => events.push(e));
  for (let i = 0; i < text.length; i += chunkSize) parser.push(text.slice(i, i + chunkSize));
  parser.end();
  return events;
}

test('parser handles a tool turn split in arbitrary chunks', () => {
  const events = parseAll(fixture('stream-tool-turn.jsonl'), 7);
  const kinds = events.map((e) => e.kind);
  assert.deepEqual(kinds, ['session', 'delta', 'delta', 'assistantText', 'tool', 'toolResult', 'tool', 'toolResult', 'assistantText', 'result']);
  assert.equal(events[0].sessionId, '11111111-2222-3333-4444-555555555555');
  assert.equal(events[3].streamed, true, 'text already streamed as deltas');
  assert.equal(events[4].summary, 'Premiere · list_sequence_tracks');
  assert.equal(events[6].summary, 'Bash · Generate AI B-roll');
  assert.equal(events[7].isError, true);
  assert.equal(events[8].streamed, false);
  const result = events[9];
  assert.equal(result.ok, true);
  assert.equal(result.costUsd, 0.12);
  assert.deepEqual(result.denials, [{ tool: 'Bash', input: { command: 'higgsfield generate create --model seedance_2_0_mini --prompt nails' }, rule: 'Bash(higgsfield generate create:*)' }]);
});

test('parser flags an expired login as an auth error (real CLI output)', () => {
  const events = parseAll(fixture('stream-auth-error.jsonl'), 64);
  const result = events.find((e) => e.kind === 'result');
  assert.equal(result.ok, false);
  assert.equal(result.authError, true);
  assert.ok(events.some((e) => e.kind === 'session'));
  assert.ok(!events.some((e) => e.kind === 'log'), 'hook events are ignored, not logged as garbage');
});

test('parser reports non-JSON lines as log events', () => {
  const events = parseAll('oops not json\n', 100);
  assert.deepEqual(events, [{ kind: 'log', text: 'oops not json' }]);
});

test('extractReplies finds a question and numbered options', () => {
  const r = claude.extractReplies('Tengo 3 pistas. ¿Qué hago con el B-roll?\n\n1. Buscar stock en Envato\n2) Generar con Higgsfield (≈5 créditos)\n3. Dejarlo así');
  assert.equal(r.question, true);
  assert.deepEqual(r.options.map((o) => o.reply), ['1', '2', '3']);
  assert.equal(r.options[1].label, 'Generar con Higgsfield (≈5 créditos)');
  const none = claude.extractReplies('Listo, exporté el draft3.');
  assert.deepEqual(none, { question: false, options: [] });
  const yesNo = claude.extractReplies('¿Aplico el corte?');
  assert.equal(yesNo.question, true);
  assert.deepEqual(yesNo.options, []);
});

test('permissionRule narrows Bash to the first words and keeps other tools whole', () => {
  assert.equal(claude.permissionRule('Bash', { command: 'python -I x.py --a' }), 'Bash(python -I:*)');
  assert.equal(claude.permissionRule('Bash', { command: 'ffmpeg -i a b' }), 'Bash(ffmpeg -i:*)');
  assert.equal(claude.permissionRule('Bash', { command: 'ls' }), 'Bash(ls:*)');
  assert.equal(claude.permissionRule('WebFetch', { url: 'x' }), 'WebFetch');
});

test('buildArgs: print mode, stream-json, resume, allow list as one argument, prompt never in argv', () => {
  const args = claude.buildArgs({ sessionId: 'abc', systemPrompt: 'SYS', allowedTools: ['Read', 'Bash(ls:*)'], permissionMode: 'acceptEdits' });
  assert.deepEqual(args.slice(0, 5), ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages']);
  assert.equal(args[args.indexOf('--append-system-prompt') + 1], 'SYS');
  assert.equal(args[args.indexOf('--allowedTools') + 1], 'Read,Bash(ls:*)');
  assert.equal(args[args.indexOf('--resume') + 1], 'abc');
  assert.equal(args[args.indexOf('--permission-mode') + 1], 'acceptEdits');
  const fresh = claude.buildArgs({ systemPrompt: 'S', allowedTools: [] });
  assert.equal(fresh.includes('--resume'), false);
  assert.equal(fresh.includes('--allowedTools'), false);
});

test('systemPrompt names the project root and the brief', () => {
  const s = claude.systemPrompt({ root: 'D:/Clients/demo-client', hasBrief: true });
  assert.match(s, /heaven-edit/);
  assert.match(s, /D:\/Clients\/demo-client/);
  assert.match(s, /\.heaven-edit\/brief\.md/);
  assert.doesNotMatch(claude.systemPrompt({ root: null, hasBrief: false }), /brief\.md first/);
});

test('findCli prefers node + npm cli.js, then a native claude.exe', () => {
  const exists = (set) => (p) => set.has(p.replace(/\\/g, '/'));
  const env = { APPDATA: 'C:/AD', USERPROFILE: 'C:/U', ProgramFiles: 'C:/PF' };
  const a = claude.findCli({ env, platform: 'win32', exists: exists(new Set(['C:/AD/npm/node_modules/@anthropic-ai/claude-code/cli.js', 'C:/PF/nodejs/node.exe'])) });
  assert.deepEqual(a, { command: 'C:/PF/nodejs/node.exe', args: ['C:/AD/npm/node_modules/@anthropic-ai/claude-code/cli.js'] });
  const b = claude.findCli({ env, platform: 'win32', exists: exists(new Set(['C:/U/.local/bin/claude.exe'])) });
  assert.deepEqual(b, { command: 'C:/U/.local/bin/claude.exe', args: [] });
  assert.equal(claude.findCli({ env, platform: 'win32', exists: () => false }), null);
});

test('runTurn spawns without a shell, writes the prompt to stdin and streams events', async () => {
  const spawned = [];
  const fakeSpawn = (command, args, opts) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    let stdin = '';
    child.stdin = { write: (t) => (stdin += t), end: () => {
      setTimeout(() => {
        child.stdout.emit('data', Buffer.from(fixture('stream-tool-turn.jsonl')));
        child.emit('close', 0);
      }, 1);
    } };
    child.kill = () => child.emit('close', null);
    spawned.push({ command, args, opts, get stdin() { return stdin; } });
    return child;
  };
  const events = [];
  const turn = claude.runTurn({
    spawn: fakeSpawn,
    cli: { command: 'node.exe', args: ['cli.js'] },
    cwd: 'C:/project',
    prompt: 'hola',
    systemPrompt: 'S',
    allowedTools: ['Read'],
    onEvent: (e) => events.push(e),
  });
  const code = await turn.done;
  assert.equal(code, 0);
  assert.equal(spawned[0].command, 'node.exe');
  assert.equal(spawned[0].args[0], 'cli.js');
  assert.equal(spawned[0].opts.shell, false);
  assert.equal(spawned[0].opts.cwd, 'C:/project');
  assert.equal(spawned[0].stdin, 'hola');
  assert.equal(events.at(-1).kind, 'result');
});

test('default allow-list has no interpreter or agent that could run anything unasked', () => {
  const risky = claude.DEFAULT_ALLOWED_TOOLS.filter((t) => /^(Agent|Task)$|^Bash(\((python|py|node|npx|find|bash|sh|cmd|powershell)\b.*\))?$/.test(t));
  assert.deepEqual(risky, []);
});

test('ruleScope says what an Allow click really grants', () => {
  assert.match(claude.ruleScope('Bash(python -I:*)'), /python -I/);
  assert.match(claude.ruleScope('Bash(python -I:*)'), /todos los proyectos/);
  assert.match(claude.ruleScope('WebFetch'), /WebFetch/);
});
