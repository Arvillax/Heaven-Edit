'use strict';
/** Health checks for the tools the Heaven Edit skills depend on. */

function premiereAdvice(version) {
  const major = parseInt(String(version || ''), 10);
  if (!major) return { level: 'unknown', text: 'Versión de Premiere desconocida' };
  if (major >= 27) return { level: 'warn', text: 'Premiere ' + version + ': la 27 genera "ghost clips" con el MCP. Recomendado 26.5.3.' };
  return { level: 'ok', text: 'Premiere ' + version };
}

/** CSInterface.getHostEnvironment() returns a parsed object; some hosts return its JSON string. */
function hostVersion(env) {
  try {
    const parsed = typeof env === 'string' ? JSON.parse(env) : env;
    return String((parsed && parsed.appVersion) || '');
  } catch (e) {
    return '';
  }
}

/** Runs a fixed command line through cmd.exe (no user input ever reaches it). */
function defaultExec(commandLine, timeoutMs) {
  const { execFile } = require('child_process');
  return new Promise((resolve) => {
    // Verbatim: Node would otherwise escape inner quotes as \" which cmd.exe does not understand.
    // With /s, cmd strips exactly the outer pair of quotes added here.
    const opts = { timeout: timeoutMs || 8000, windowsHide: true, windowsVerbatimArguments: true };
    execFile('cmd.exe', ['/d', '/s', '/c', '"' + commandLine + '"'], opts, (err, stdout, stderr) => {
      const out = String(stdout || stderr || (err && err.message) || '').trim().split(/\r?\n/)[0];
      resolve({ ok: !err, out });
    });
  });
}

const CHECKS = [
  { id: 'ffmpeg', label: 'ffmpeg', cmd: 'ffmpeg -hide_banner -version' },
  { id: 'ffprobe', label: 'ffprobe', cmd: 'ffprobe -hide_banner -version' },
  { id: 'python', label: 'Python', cmd: 'python --version' },
  { id: 'whisper', label: 'faster-whisper + numpy', cmd: 'python -I -c "import faster_whisper, numpy; print(\'ok\')"' },
  { id: 'node', label: 'Node.js', cmd: 'node --version' },
  { id: 'higgsfield', label: 'Higgsfield CLI', cmd: 'higgsfield --version' },
];

async function runChecks(opts) {
  opts = opts || {};
  const exec = opts.exec || defaultExec;
  const results = await Promise.all(
    CHECKS.map(async (c) => {
      const r = await exec(c.cmd, 10000);
      return { id: c.id, label: c.label, ok: r.ok, detail: r.out };
    })
  );
  if (opts.cli) {
    const line = [opts.cli.command].concat(opts.cli.args).map((a) => '"' + a + '"').join(' ') + ' --version';
    const r = await exec(line, 15000);
    results.push({ id: 'claude', label: 'Claude Code CLI', ok: r.ok, detail: r.out });
  } else {
    results.push({ id: 'claude', label: 'Claude Code CLI', ok: false, detail: 'No encontrado. Instalalo con: npm install -g @anthropic-ai/claude-code' });
  }
  return results;
}

module.exports = { hostVersion, premiereAdvice, runChecks, CHECKS };
