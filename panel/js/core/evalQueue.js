'use strict';
/**
 * Single-flight queue for CSInterface.evalScript.
 *
 * Every ExtendScript call in the panel (MCP bridge commands, UI reads, markers,
 * pings) goes through ONE instance of this queue. Starting a second evalScript
 * while the first native callback is still outstanding wedges CEP until
 * Premiere restarts (upstream adobe-premiere-pro-mcp issue 86), so a timed-out
 * job rejects its waiter but keeps the slot until Premiere actually answers.
 *
 * Behaviour ported from MCP Bridge (CEP) bridge-cep.js, MIT License,
 * Copyright (c) 2025-2026 hetpatel-11. See panel/NOTICE.md.
 */

function parseEvalResult(result) {
  if (result === 'EvalScript error.' || result === 'EvalScript error') {
    throw new Error(
      'ExtendScript execution failed via CEP evalScript(). ' +
        'This is usually a host-side scripting failure or CEP compatibility issue.'
    );
  }
  if (typeof result === 'string' && result.indexOf('Error') === 0) {
    throw new Error(result);
  }
  try {
    return JSON.parse(result);
  } catch (e) {
    return result;
  }
}

function createEvalQueue(options) {
  const evalScript = options.evalScript;
  const prelude = options.prelude || '';
  const defaultTimeoutMs = options.defaultTimeoutMs || 45000;
  const setTimer = options.setTimer || setTimeout;
  const clearTimer = options.clearTimer || clearTimeout;
  const now = options.now || Date.now;

  const pending = [];
  let busy = false;
  let lastOkAt = 0;
  let completed = 0;
  let failed = 0;
  let current = null;

  function release() {
    busy = false;
    current = null;
    pump();
  }

  function pump() {
    if (busy || pending.length === 0) return;
    busy = true;
    const job = pending.shift();
    current = { label: job.label, startedAt: now() };
    runJob(job);
  }

  function runJob(job) {
    let waiterSettled = false;
    let nativeSettled = false;
    // Never below the default; the MCP server asks for up to 300 s on batch tools.
    let timeoutMs = defaultTimeoutMs;
    if (typeof job.timeoutMs === 'number' && job.timeoutMs > timeoutMs) timeoutMs = job.timeoutMs;

    function settle(err, value) {
      if (waiterSettled) return;
      waiterSettled = true;
      if (err) {
        failed++;
        job.reject(err);
      } else {
        completed++;
        job.resolve(value);
      }
    }

    const timeoutId = setTimer(function () {
      settle(new Error('ExtendScript execution timed out after ' + timeoutMs + 'ms. Premiere Pro did not return a result.'));
      // The slot is NOT released here: see the header comment.
    }, timeoutMs);

    const fullScript = job.raw || !prelude ? job.script : prelude + '\n' + job.script;
    try {
      evalScript(fullScript, function (result) {
        clearTimer(timeoutId);
        if (result !== 'EvalScript error.' && result !== 'EvalScript error') lastOkAt = now();
        // Defer off the evalScript stack so mixed-context Node I/O cannot block PlugPlug.
        setTimer(function () {
          if (!waiterSettled) {
            try {
              settle(null, parseEvalResult(result));
            } catch (e) {
              settle(e);
            }
          }
          if (!nativeSettled) {
            nativeSettled = true;
            release();
          }
        }, 0);
      });
    } catch (e) {
      clearTimer(timeoutId);
      settle(e);
      release();
    }
  }

  return {
    /** Run a script; resolves with the parsed result, rejects with an Error. */
    run(script, opts) {
      opts = opts || {};
      return new Promise(function (resolve, reject) {
        pending.push({ script, timeoutMs: opts.timeoutMs, raw: !!opts.raw, label: opts.label || '', resolve, reject });
        pump();
      });
    },
    /** True while a job is native or waiting. */
    isBusy() {
      return busy || pending.length > 0;
    },
    /** Liveness ping that only runs when nothing else is queued. */
    ping() {
      if (busy || pending.length > 0) return null;
      return this.run('app.version', { raw: true, label: 'ping', timeoutMs: defaultTimeoutMs }).catch(function () {
        return null;
      });
    },
    stats() {
      return { busy, pending: pending.length, current, lastOkAt, completed, failed };
    },
    get lastOkAt() {
      return lastOkAt;
    },
  };
}

module.exports = { createEvalQueue, parseEvalResult };
