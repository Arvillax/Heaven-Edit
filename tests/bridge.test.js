'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createEvalQueue, parseEvalResult } = require('../panel/js/core/evalQueue');
const { createBridge, validateScript, sanitizeTempDirectoryInput, EXTENDSCRIPT_COMPAT_HELPERS } = require('../panel/js/core/bridge');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'he-bridge-'));
}

// Fake CSInterface.evalScript: records concurrency and lets the test settle calls by hand.
function fakeHost() {
  const calls = [];
  let inFlight = 0;
  let maxInFlight = 0;
  return {
    calls,
    get maxInFlight() { return maxInFlight; },
    evalScript(script, cb) {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      calls.push({ script, settle(result) { inFlight--; cb(result); } });
    },
  };
}

const tick = () => new Promise((r) => setTimeout(r, 5));

test('queue never runs two evalScripts at once', async () => {
  const host = fakeHost();
  const q = createEvalQueue({ evalScript: host.evalScript });
  const a = q.run('1');
  const b = q.run('2');
  await tick();
  assert.equal(host.calls.length, 1, 'second job waits for the first');
  host.calls[0].settle('"one"');
  assert.equal(await a, 'one');
  await tick();
  assert.equal(host.calls.length, 2);
  host.calls[1].settle('{"n":2}');
  assert.deepEqual(await b, { n: 2 });
  assert.equal(host.maxInFlight, 1);
});

test('queue prepends the prelude to every script', async () => {
  const host = fakeHost();
  const q = createEvalQueue({ evalScript: host.evalScript, prelude: '//P' });
  const p = q.run('app.version');
  await tick();
  assert.equal(host.calls[0].script, '//P\napp.version');
  host.calls[0].settle('27.0');
  assert.equal(await p, 27);
});

test('timeout rejects the waiter but keeps the slot until the native callback', async () => {
  const host = fakeHost();
  const q = createEvalQueue({ evalScript: host.evalScript, defaultTimeoutMs: 20 });
  const a = q.run('slow');
  const b = q.run('next');
  await assert.rejects(a, /timed out/);
  await tick();
  assert.equal(host.calls.length, 1, 'next job must not start while the first is still native');
  host.calls[0].settle('late');
  await tick();
  assert.equal(host.calls.length, 2);
  host.calls[1].settle('"ok"');
  assert.equal(await b, 'ok');
});

test('parseEvalResult maps host errors and JSON', () => {
  assert.throws(() => parseEvalResult('EvalScript error.'), /evalScript/);
  assert.throws(() => parseEvalResult('Error: boom'), /boom/);
  assert.deepEqual(parseEvalResult('{"a":1}'), { a: 1 });
  assert.equal(parseEvalResult('plain text'), 'plain text');
});

test('validateScript blocks the same patterns as MCP Bridge', () => {
  assert.equal(validateScript('app.version'), true);
  for (const bad of ['eval(1)', 'new Function("x")', 'require("fs")', 'process.exit()', 'child_process', '__dirname', '__filename']) {
    assert.equal(validateScript(bad), false, bad);
  }
  assert.equal(validateScript('x'.repeat(500001)), false);
  assert.equal(validateScript(''), false);
});

test('sanitizeTempDirectoryInput accepts JSON env snippets and rejects /tmp on win32', () => {
  assert.equal(sanitizeTempDirectoryInput('{"PREMIERE_TEMP_DIR":"C:\\\\Temp\\\\x"}', 'win32'), 'C:\\Temp\\x');
  assert.equal(sanitizeTempDirectoryInput('"C:\\Temp\\y"', 'win32'), 'C:\\Temp\\y');
  assert.equal(sanitizeTempDirectoryInput('/tmp/premiere-mcp-bridge', 'win32'), '');
  assert.equal(sanitizeTempDirectoryInput('/tmp/premiere-mcp-bridge', 'darwin'), '/tmp/premiere-mcp-bridge');
});

test('bridge round trip: command file -> response file, command removed, heartbeat written', async () => {
  const dir = tmpDir();
  const host = fakeHost();
  const q = createEvalQueue({ evalScript: host.evalScript, prelude: EXTENDSCRIPT_COMPAT_HELPERS });
  const bridge = createBridge({ queue: q, tempDir: dir });
  bridge.start();
  fs.writeFileSync(path.join(dir, 'command-abc.json'), JSON.stringify({ id: 'abc', script: 'JSON.stringify({ok:true})', timeoutMs: 1000 }));
  fs.writeFileSync(path.join(dir, '.tmp-zzz.json'), '{"id":"zzz","script":"x"}');
  bridge.tick();
  bridge.tick(); // a second tick while busy must not pick the same file again
  await tick();
  assert.equal(host.calls.length, 1);
  assert.ok(host.calls[0].script.startsWith(EXTENDSCRIPT_COMPAT_HELPERS));
  host.calls[0].settle('{"ok":true}');
  await tick();
  const resp = JSON.parse(fs.readFileSync(path.join(dir, 'response-abc.json'), 'utf8'));
  assert.equal(resp.success, true);
  assert.deepEqual(resp.result, { ok: true });
  assert.equal(fs.existsSync(path.join(dir, 'command-abc.json')), false);
  assert.equal(fs.existsSync(path.join(dir, 'response-abc.json.part')), false);
  assert.equal(fs.existsSync(path.join(dir, '.tmp-zzz.json')), true, 'staging files are ignored');
  bridge.tick();
  const hb = JSON.parse(fs.readFileSync(path.join(dir, 'bridge-heartbeat.json'), 'utf8'));
  assert.equal(hb.started, true);
  assert.equal(typeof hb.t, 'number');
  assert.equal(typeof hb.scriptOkAt, 'number');
});

test('bridge answers invalid scripts and broken JSON without calling Premiere', async () => {
  const dir = tmpDir();
  const host = fakeHost();
  const bridge = createBridge({ queue: createEvalQueue({ evalScript: host.evalScript }), tempDir: dir });
  bridge.start();
  fs.writeFileSync(path.join(dir, 'command-bad.json'), JSON.stringify({ id: 'bad', script: 'require("fs")' }));
  bridge.tick();
  await tick();
  const resp = JSON.parse(fs.readFileSync(path.join(dir, 'response-bad.json'), 'utf8'));
  assert.deepEqual([resp.success, resp.error], [false, 'Script validation failed']);
  fs.writeFileSync(path.join(dir, 'command-broken.json'), '{not json');
  bridge.tick();
  await tick();
  assert.ok(JSON.parse(fs.readFileSync(path.join(dir, 'response-broken.json'), 'utf8')).error);
  assert.equal(host.calls.length, 0);
});

test('a throwing UI callback never stops the bridge from taking commands', async () => {
  const dir = tmpDir();
  const host = fakeHost();
  const bridge = createBridge({ queue: createEvalQueue({ evalScript: host.evalScript }), tempDir: dir, onChange: () => { throw new Error('ui bug'); } });
  bridge.start();
  fs.writeFileSync(path.join(dir, 'command-a.json'), JSON.stringify({ id: 'a', script: '1' }));
  bridge.tick();
  await tick();
  host.calls[0].settle('"one"');
  await tick();
  fs.writeFileSync(path.join(dir, 'command-b.json'), JSON.stringify({ id: 'b', script: '2' }));
  bridge.tick();
  await tick();
  assert.equal(host.calls.length, 2, 'second command picked up');
  host.calls[1].settle('"two"');
  await tick();
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'response-b.json'), 'utf8')).result, 'two');
});

test('stopped bridge does not pick commands but keeps the heartbeat', async () => {
  const dir = tmpDir();
  const host = fakeHost();
  const bridge = createBridge({ queue: createEvalQueue({ evalScript: host.evalScript }), tempDir: dir });
  fs.writeFileSync(path.join(dir, 'command-x.json'), JSON.stringify({ id: 'x', script: '1' }));
  bridge.tick();
  await tick();
  assert.equal(host.calls.length, 0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'bridge-heartbeat.json'), 'utf8')).started, false);
});
