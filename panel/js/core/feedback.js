'use strict';
/**
 * Feedback / learning loop helpers (reel-core/references/learning.md):
 *   lessons ledger  estilo-<area>/references/learned.md
 *                   `- [type] rule — evidence (date · client · sequence) · count · status`
 *   diffs           <root>/.heaven-edit/diff-*.json  {changes:[{type, track, text}]}
 *   exports         <root>/<renderDir>/*.mp4|*.mov newer than state.lastExportSeen
 *   notes           sequence markers named "HE: ..." at the playhead
 */
const fs = require('fs');
const path = require('path');

const LESSON = /^- \[([^\]]+)\]\s+(.*\S)\s+·\s+(\d+)\s+·\s+(candidate|confirmed|promoted|rejected)(?:\s*\(([^)]*)\))?\s*$/;
const VIDEO = /\.(mp4|mov)$/i;
const SETTLE_S = 15;

function splitLines(text) {
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  return { lines: text.split(/\r?\n/), eol };
}

function parseLessons(text) {
  const { lines } = splitLines(String(text || ''));
  const lessons = [];
  let section = '';
  lines.forEach((raw, line) => {
    const h = /^#{2,3}\s+(.*)$/.exec(raw);
    if (h) {
      section = h[1].trim();
      return;
    }
    const m = LESSON.exec(raw);
    if (!m) return;
    lessons.push({ line, type: m[1], rule: m[2], count: Number(m[3]), status: m[4], note: m[5] || '', section, raw });
  });
  return lessons;
}

function setLessonStatus(text, line, status, note) {
  const { lines, eol } = splitLines(String(text));
  const m = LESSON.exec(lines[line] || '');
  if (!m) throw new Error('Line ' + line + ' is not a lesson');
  lines[line] = '- [' + m[1] + '] ' + m[2] + ' · ' + m[3] + ' · ' + status + (note ? ' (' + note + ')' : '');
  return lines.join(eol);
}

function updateLessonFile(file, line, status, note) {
  const next = setLessonStatus(fs.readFileSync(file, 'utf8'), line, status, note);
  const staging = file + '.part';
  fs.writeFileSync(staging, next);
  fs.renameSync(staging, file);
  return parseLessons(next).find((l) => l.line === line);
}

function lessonsFileFor(stylesDir, area) {
  return area ? path.join(stylesDir, area, 'references', 'learned.md') : null;
}

/** ES3-safe string literal (JSON.stringify leaves U+2028/2029 raw). */
function esLiteral(value) {
  const BS = String.fromCharCode(92);
  return JSON.stringify(String(value))
    .split(String.fromCharCode(0x2028)).join(BS + 'u2028')
    .split(String.fromCharCode(0x2029)).join(BS + 'u2029');
}

function markerScript(comment, name) {
  return [
    '(function(){',
    '  var seq = app.project.activeSequence;',
    '  if (!seq) return JSON.stringify({ ok: false, error: "No active sequence" });',
    '  var pos = seq.getPlayerPosition();',
    '  var m = seq.markers.createMarker(pos.seconds);',
    '  m.name = ' + esLiteral(name || 'HE: nota') + ';',
    '  m.comments = ' + esLiteral(comment) + ';',
    '  return JSON.stringify({ ok: true, seconds: pos.seconds, sequence: seq.name });',
    '})();',
  ].join('\n');
}

function summarizeDiff(diff, limit) {
  const changes = (diff && Array.isArray(diff.changes) && diff.changes) || [];
  const counts = {};
  for (const c of changes) counts[c.type] = (counts[c.type] || 0) + 1;
  return { total: changes.length, counts, items: changes.slice(0, limit || 8).map((c) => (c.track ? c.track + ' · ' : '') + c.text) };
}

function latestDiff(root) {
  const dir = path.join(root, '.heaven-edit');
  let names;
  try {
    names = fs.readdirSync(dir).filter((n) => /^diff-.*\.json$/.test(n));
  } catch (e) {
    return null;
  }
  if (!names.length) return null;
  const newest = names
    .map((n) => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs }))
    .sort((a, b) => b.t - a.t || (a.n < b.n ? 1 : -1))[0].n;
  try {
    return { file: newest, diff: JSON.parse(fs.readFileSync(path.join(dir, newest), 'utf8')) };
  } catch (e) {
    return null;
  }
}

function newExports(root, state, nowSeconds) {
  state = state || {};
  const render = path.join(root, state.renderDir || 'render');
  const seen = Number(state.lastExportSeen || 0);
  const now = nowSeconds == null ? Date.now() / 1000 : nowSeconds;
  let entries;
  try {
    entries = fs.readdirSync(render, { withFileTypes: true });
  } catch (e) {
    return [];
  }
  return entries
    .filter((e) => e.isFile() && VIDEO.test(e.name))
    .map((e) => ({ name: e.name, mtime: fs.statSync(path.join(render, e.name)).mtimeMs / 1000 }))
    .filter((f) => seen < f.mtime && f.mtime < now - SETTLE_S)
    .sort((a, b) => a.mtime - b.mtime)
    .map((f) => f.name);
}

module.exports = {
  parseLessons,
  setLessonStatus,
  updateLessonFile,
  lessonsFileFor,
  esLiteral,
  markerScript,
  summarizeDiff,
  latestDiff,
  newExports,
};
