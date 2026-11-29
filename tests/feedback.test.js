'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const fb = require('../panel/js/core/feedback');
const health = require('../panel/js/core/health');

const LEDGER = [
  '# Learned lessons ledger',
  '',
  'Format: `- [type] rule — evidence (date · client · sequence) · count · status`',
  '',
  '## Cut',
  '- [cut] Cut edges on audio energy — refine_edges.py (2026-11-24 · Demo Studio · Secuencia 06) · 1 · confirmed (user)',
  '- [cut] Expect manual re-trims (2026-11-25 · Demo Studio · Secuencia 06 - corte guion) · 1 · candidate',
  '',
  '## Timing',
  '- [timing] B-roll enters ON its keyword (2026-11-25 · Demo Studio) · 2 · promoted',
  '- Free note without the ledger format',
  '',
].join('\r\n');

test('parseLessons reads structured ledger lines with their section', () => {
  const lessons = fb.parseLessons(LEDGER);
  assert.equal(lessons.length, 3);
  assert.deepEqual(
    lessons.map((l) => [l.type, l.count, l.status, l.section]),
    [
      ['cut', 1, 'confirmed', 'Cut'],
      ['cut', 1, 'candidate', 'Cut'],
      ['timing', 2, 'promoted', 'Timing'],
    ]
  );
  assert.equal(lessons[0].note, 'user');
  assert.match(lessons[1].rule, /^Expect manual re-trims/);
});

test('setLessonStatus changes only the target line and keeps CRLF', () => {
  const lessons = fb.parseLessons(LEDGER);
  const out = fb.setLessonStatus(LEDGER, lessons[1].line, 'confirmed', 'user');
  const before = LEDGER.split('\r\n');
  const after = out.split('\r\n');
  assert.equal(after.length, before.length);
  for (let i = 0; i < before.length; i++) {
    if (i === lessons[1].line) assert.match(after[i], /· 1 · confirmed \(user\)$/);
    else assert.equal(after[i], before[i]);
  }
  assert.throws(() => fb.setLessonStatus(LEDGER, 0, 'confirmed'), /not a lesson/);
});

test('updateLessonFile writes atomically and reports the new status', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'he-fb-'));
  const file = path.join(dir, 'learned.md');
  fs.writeFileSync(file, LEDGER);
  const line = fb.parseLessons(LEDGER)[1].line;
  fb.updateLessonFile(file, line, 'rejected', 'user');
  assert.equal(fb.parseLessons(fs.readFileSync(file, 'utf8'))[1].status, 'rejected');
});

test('markerScript embeds text as safe ExtendScript literals', () => {
  const s = fb.markerScript('Zoom más lento "acá"\nline2 ', 'HE: nota');
  assert.match(s, /createMarker\(/);
  assert.ok(s.includes('"Zoom más lento \\"acá\\"\\nline2\\u2028"'));
  assert.ok(s.includes('"HE: nota"'));
  assert.ok(!s.includes(' '));
});

test('summarizeDiff counts change types and keeps the first lines', () => {
  const diff = { changes: [
    { type: 'move', track: 'V2', text: 'moved a' },
    { type: 'move', track: 'V2', text: 'moved b' },
    { type: 'trim', track: 'V1', text: 'trimmed c' },
  ] };
  const s = fb.summarizeDiff(diff, 2);
  assert.deepEqual(s.counts, { move: 2, trim: 1 });
  assert.deepEqual(s.items, ['V2 · moved a', 'V2 · moved b']);
  assert.equal(s.total, 3);
});

test('latestDiff picks the newest diff-*.json', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'he-fb-'));
  const he = path.join(root, '.heaven-edit');
  fs.mkdirSync(he);
  fs.writeFileSync(path.join(he, 'diff-20261124.json'), '{"changes":[]}');
  fs.writeFileSync(path.join(he, 'diff-20261125.json'), '{"changes":[{"type":"add","track":"V1","text":"x"}]}');
  const d = fb.latestDiff(root);
  assert.equal(d.file, 'diff-20261125.json');
  assert.equal(d.diff.changes.length, 1);
  assert.equal(fb.latestDiff(fs.mkdtempSync(path.join(os.tmpdir(), 'he-fb-'))), null);
});

test('newExports mirrors export_watch.py: video only, newer than lastSeen, settled 15 s', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'he-fb-'));
  const render = path.join(root, 'render');
  fs.mkdirSync(render);
  const touch = (name, t) => {
    fs.writeFileSync(path.join(render, name), 'x');
    fs.utimesSync(path.join(render, name), t, t);
  };
  touch('old.mp4', 1000);
  touch('draft2.mp4', 2000);
  touch('draft3.MOV', 2100);
  touch('writing.mp4', 2995);
  touch('notes.txt', 2050);
  assert.deepEqual(fb.newExports(root, { renderDir: 'render', lastExportSeen: 1500 }, 3000), ['draft2.mp4', 'draft3.MOV']);
  assert.deepEqual(fb.newExports(root, { lastExportSeen: 1500 }, 3000), ['draft2.mp4', 'draft3.MOV'], 'renderDir defaults to render');
  assert.deepEqual(fb.newExports(path.join(root, 'nope'), {}, 3000), []);
});

test('premiereAdvice warns on 27.x ghost clips and accepts 26.x', () => {
  assert.equal(health.premiereAdvice('27.0.1').level, 'warn');
  assert.equal(health.premiereAdvice('26.5.3').level, 'ok');
  assert.equal(health.premiereAdvice('').level, 'unknown');
});

test('runChecks reports each tool from injected exec results', async () => {
  const exec = async (cmd) => {
    if (/ffmpeg/.test(cmd)) return { ok: true, out: 'ffmpeg version 7.1-full' };
    if (/faster_whisper/.test(cmd)) return { ok: false, out: "No module named 'faster_whisper'" };
    return { ok: true, out: 'v1' };
  };
  const results = await health.runChecks({ exec, cli: null });
  const byId = Object.fromEntries(results.map((r) => [r.id, r]));
  assert.equal(byId.ffmpeg.ok, true);
  assert.equal(byId.ffmpeg.detail, 'ffmpeg version 7.1-full');
  assert.equal(byId.whisper.ok, false);
  assert.equal(byId.claude.ok, false, 'missing CLI is reported');
});

test('hostVersion accepts the object real CSInterface returns, and a JSON string', () => {
  assert.equal(health.hostVersion({ appVersion: '26.5.3' }), '26.5.3');
  assert.equal(health.hostVersion('{"appVersion":"26.5.3"}'), '26.5.3');
  assert.equal(health.hostVersion(null), '');
  assert.equal(health.hostVersion('not json'), '');
});
