'use strict';
/**
 * File-queue bridge between the `adobe-premiere-pro-mcp` server and Premiere.
 *
 * Protocol (unchanged from MCP Bridge (CEP), so the npm server works as is):
 *   server writes   <tempDir>/.tmp-<id>.json, renames it to command-<id>.json
 *                   {id, script, timeoutMs, timestamp}
 *   panel answers   response-<id>.json (written as .part then renamed)
 *                   {success, result, timestamp} | {success:false, error}
 *   panel writes    bridge-heartbeat.json {t, started, scriptOkAt} every tick
 *
 * Ported from MCP Bridge (CEP) bridge-cep.js, MIT License,
 * Copyright (c) 2025-2026 hetpatel-11. See panel/NOTICE.md.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EXTENDSCRIPT_COMPAT_HELPERS } = require('./compatHelpers');

const HEARTBEAT_FILE = 'bridge-heartbeat.json';
const DIAGNOSTICS_FILE = 'premiere-mcp-diagnostics-latest.json';

function validateScript(script) {
  if (!script || typeof script !== 'string') return false;
  const dangerous = [
    /eval\s*\(/i,
    /\bnew\s+Function\s*\(/i,
    /\brequire\s*\(/i,
    /\b__dirname\b/i,
    /\b__filename\b/i,
    /\bprocess\./i,
    /\bchild_process\b/i,
  ];
  for (const re of dangerous) if (re.test(script)) return false;
  return script.length <= 500000;
}

function sanitizeTempDirectoryInput(value, platform) {
  platform = platform || os.platform();
  if (!value || typeof value !== 'string') return '';
  let trimmed = value.trim();
  const normalize = (p) => p.trim().replace(/\\\\/g, '\\');
  try {
    if (trimmed.charAt(0) === '{') {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed.PREMIERE_TEMP_DIR === 'string') return normalize(parsed.PREMIERE_TEMP_DIR);
      if (parsed && typeof parsed.tempDirectory === 'string') return normalize(parsed.tempDirectory);
    }
  } catch (e) {
    /* fall through to the literal forms */
  }
  const envMatch = trimmed.match(/["']?PREMIERE_TEMP_DIR["']?\s*:\s*["']([^"']+)["']/);
  trimmed = envMatch && envMatch[1] ? normalize(envMatch[1]) : normalize(trimmed.replace(/^["']|["']$/g, ''));
  if (platform === 'win32' && /^\/tmp(?:\/|$)/.test(trimmed)) return '';
  return trimmed;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return null;
  }
}

/**
 * Same priority as MCP Bridge: ~/.premiere-mcp-bridge/config.json tempDirectory,
 * then PREMIERE_TEMP_DIR / %TEMP%\premiere-mcp-bridge (and a config.json inside it).
 */
function resolveTempDirectory(env) {
  env = env || process.env;
  const home = os.homedir();
  const panelConfig = readJson(path.join(home, '.premiere-mcp-bridge', 'config.json')) || {};
  if (panelConfig.tempDirectory) {
    const fromConfig = sanitizeTempDirectoryInput(panelConfig.tempDirectory);
    if (fromConfig) return fromConfig;
  }
  let fallback;
  if (env.PREMIERE_TEMP_DIR && sanitizeTempDirectoryInput(env.PREMIERE_TEMP_DIR)) {
    fallback = sanitizeTempDirectoryInput(env.PREMIERE_TEMP_DIR);
  } else {
    const base = os.platform() === 'win32' ? env.TEMP || env.TMP || 'C:\\Temp' : '/tmp';
    fallback = path.join(base, 'premiere-mcp-bridge');
  }
  const inner = readJson(path.join(fallback, 'config.json'));
  if (inner && inner.tempDirectory && sanitizeTempDirectoryInput(inner.tempDirectory)) {
    return sanitizeTempDirectoryInput(inner.tempDirectory);
  }
  return fallback;
}

function ensureDirectory(dir) {
  const resolved = path.resolve(dir);
  if (!fs.existsSync(resolved)) fs.mkdirSync(resolved, { recursive: true });
  if (!fs.statSync(resolved).isDirectory()) throw new Error('Temp path is not a directory: ' + resolved);
  return resolved;
}

function writeJsonAtomic(file, payload) {
  const staging = file + '.part';
  fs.writeFileSync(staging, JSON.stringify(payload, null, 2));
  fs.renameSync(staging, file);
}

function createBridge(options) {
  const queue = options.queue;
  const log = options.log || function () {};
  const uiCallback = options.onChange || function () {};
  // A UI error must never stall the queue: the MCP server depends on it.
  function onChange() {
    try {
      uiCallback();
    } catch (e) {
      try {
        log('UI callback failed: ' + e.message, 'error');
      } catch (e2) {
        /* nothing else to do */
      }
    }
  }
  let tempDir = options.tempDir || resolveTempDirectory();
  let started = false;
  const inFlight = new Set();
  const history = []; // last few commands for the Estado tab

  function record(id, status, extra) {
    let item = history.find((h) => h.id === id);
    if (!item) {
      item = { id, status, at: Date.now() };
      history.push(item);
      if (history.length > 20) history.shift();
    }
    Object.assign(item, { status }, extra || {});
    onChange();
  }

  function directory() {
    try {
      return ensureDirectory(tempDir);
    } catch (e) {
      log('Cannot use bridge folder ' + tempDir + ': ' + e.message, 'error');
      return null;
    }
  }

  function writeHeartbeat(dir) {
    try {
      fs.writeFileSync(path.join(dir, HEARTBEAT_FILE), JSON.stringify({ t: Date.now(), started, scriptOkAt: queue.lastOkAt || null }));
    } catch (e) {
      /* heartbeat is best effort */
    }
  }

  function respond(commandFile, payload) {
    const responseFile = commandFile.replace(/command-([^\\/]*)$/, 'response-$1');
    try {
      writeJsonAtomic(responseFile, payload);
    } catch (e) {
      log('Could not write response: ' + e.message, 'error');
    }
    // Guarded on its own: the server deletes the command on its timeout path.
    try {
      fs.unlinkSync(commandFile);
    } catch (e) {
      /* already gone */
    }
  }

  function processCommandFile(file) {
    const name = path.basename(file);
    inFlight.add(name);
    let command;
    try {
      command = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      log('Unreadable command ' + name + ': ' + e.message, 'error');
      respond(file, { error: e.message, timestamp: new Date().toISOString() });
      inFlight.delete(name);
      return;
    }
    const id = command.id || name;
    record(id, 'executing', { script: String(command.script || '').slice(0, 60) });
    if (!validateScript(command.script)) {
      respond(file, { success: false, error: 'Script validation failed' });
      record(id, 'failed');
      inFlight.delete(name);
      return;
    }
    queue
      .run(command.script, { timeoutMs: command.timeoutMs, label: 'mcp ' + id })
      .then(
        (result) => {
          respond(file, { success: true, result, timestamp: new Date().toISOString() });
          record(id, 'completed');
        },
        (err) => {
          respond(file, { success: false, error: err.message });
          record(id, 'failed', { error: err.message });
        }
      )
      .catch((e) => log('Bridge error: ' + e.message, 'error'))
      .finally(() => inFlight.delete(name));
  }

  function pickCommand(dir) {
    let files;
    try {
      files = fs.readdirSync(dir);
    } catch (e) {
      return;
    }
    for (const f of files) {
      if (f.indexOf('command-') === 0 && f.slice(-5) === '.json' && !inFlight.has(f)) {
        processCommandFile(path.join(dir, f));
        return;
      }
    }
  }

  return {
    start() {
      started = true;
      log('Bridge watching ' + tempDir + ' (must match PREMIERE_TEMP_DIR of the MCP server)', 'info');
      onChange();
    },
    stop() {
      started = false;
      onChange();
    },
    /** Called every 250 ms by the panel. */
    tick() {
      const dir = directory();
      if (!dir) return;
      writeHeartbeat(dir);
      if (started && !queue.isBusy() && inFlight.size === 0) pickCommand(dir);
    },
    setTempDirectory(value) {
      const clean = sanitizeTempDirectoryInput(value);
      if (!clean) throw new Error('Invalid folder');
      tempDir = clean;
      const dir = ensureDirectory(tempDir);
      fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ tempDirectory: tempDir }, null, 2));
      const cfgDir = path.join(os.homedir(), '.premiere-mcp-bridge');
      ensureDirectory(cfgDir);
      const cfgFile = path.join(cfgDir, 'config.json');
      const cfg = readJson(cfgFile) || {};
      cfg.tempDirectory = tempDir;
      fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
      onChange();
    },
    /** Same checks as MCP Bridge "Run Diagnostics"; writes the report next to the queue. */
    async runDiagnostics(hostEnvironment) {
      const report = { generatedAt: new Date().toISOString(), panel: 'Heaven Edit', tempDirectory: tempDir, hostEnvironment: hostEnvironment || null, checks: [] };
      const checks = [
        ['eval_string', '(function(){ return "cep-ok"; })();'],
        ['app_version', '(function(){ try { return JSON.stringify({ appVersion: app.version, appName: app.name }); } catch (e) { return JSON.stringify({ error: String(e) }); } })();'],
        ['project_access', '(function(){ try { return JSON.stringify({ projectName: (app.project && app.project.name) ? app.project.name : "No project open" }); } catch (e) { return JSON.stringify({ error: String(e) }); } })();'],
      ];
      for (const [name, script] of checks) {
        try {
          report.checks.push({ name, success: true, details: await queue.run(script, { label: 'diag ' + name }) });
        } catch (e) {
          report.checks.push({ name, success: false, details: e.message });
        }
      }
      const dir = directory();
      if (dir) {
        try {
          fs.writeFileSync(path.join(dir, DIAGNOSTICS_FILE), JSON.stringify(report, null, 2));
        } catch (e) {
          /* report still returned */
        }
      }
      return report;
    },
    status() {
      return { started, tempDir, inFlight: inFlight.size, history: history.slice().reverse() };
    },
  };
}

module.exports = {
  createBridge,
  validateScript,
  sanitizeTempDirectoryInput,
  resolveTempDirectory,
  writeJsonAtomic,
  EXTENDSCRIPT_COMPAT_HELPERS,
  HEARTBEAT_FILE,
};
