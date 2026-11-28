'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const project = require('../panel/js/core/project');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'he-project-'));
}

test('root resolution: folder of the .prproj, or its parent when it is a premiere subfolder or the parent has .heaven-edit', () => {
  const base = tmpDir();
  fs.mkdirSync(path.join(base, 'demo-client', 'premier'), { recursive: true });
  assert.equal(project.resolveProjectRoot(path.join(base, 'demo-client', 'premier', 'g.prproj')), path.join(base, 'demo-client'));

  fs.mkdirSync(path.join(base, 'mev'), { recursive: true });
  assert.equal(project.resolveProjectRoot(path.join(base, 'mev', 'larach_P26.prproj')), path.join(base, 'mev'));

  fs.mkdirSync(path.join(base, 'on', '.heaven-edit'), { recursive: true });
  fs.mkdirSync(path.join(base, 'on', 'edits'), { recursive: true });
  assert.equal(project.resolveProjectRoot(path.join(base, 'on', 'edits', 'x.prproj')), path.join(base, 'on'));

  assert.equal(project.resolveProjectRoot(''), null);
});

test('brief round trip writes brief.json and brief.md, keeping unknown fields', () => {
  const root = tmpDir();
  const saved = project.saveBrief(root, { client: 'Demo Studio', area: 'estilo-salon', script: 'Hola\nSoy Demo', brandColors: ['#ff3399'], custom: 'kept' });
  assert.equal(saved.client, 'Demo Studio');
  const loaded = project.loadBrief(root);
  assert.equal(loaded.client, 'Demo Studio');
  assert.equal(loaded.custom, 'kept');
  assert.equal(loaded.platform, '', 'defaults filled');
  assert.ok(loaded.updatedAt);
  const md = fs.readFileSync(path.join(root, '.heaven-edit', 'brief.md'), 'utf8');
  assert.match(md, /^# Project brief — Demo Studio/);
  assert.match(md, /- Style: estilo-salon/);
  assert.match(md, /## Script\n\nHola\nSoy Demo/);
  assert.match(md, /- Brand colors: #ff3399/);
  assert.doesNotMatch(md, /## Music/, 'empty sections are skipped');
});

test('loadBrief on a project without one returns defaults', () => {
  const b = project.loadBrief(tmpDir());
  assert.equal(b.client, '');
  assert.deepEqual(b.brandColors, []);
});

test('registerProject keeps the existing format, adds once, forward slashes, case-insensitive dedupe', () => {
  const dir = tmpDir();
  const reg = path.join(dir, 'projects.json');
  fs.writeFileSync(reg, '{\n  "projects": ["D:/Clients/demo-client"]\n}\n');
  assert.equal(project.registerProject(reg, 'D:\\Clients\\demo-client'), false);
  assert.equal(project.registerProject(reg, 'd:/clients/DEMO-CLIENT/'), false);
  assert.equal(project.registerProject(reg, 'D:\\Clients\\event-client'), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(reg, 'utf8')).projects, ['D:/Clients/demo-client', 'D:/Clients/event-client']);
  const fresh = path.join(dir, 'sub', 'projects.json');
  assert.equal(project.registerProject(fresh, 'C:\\x'), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(fresh, 'utf8')), { projects: ['C:/x'] });
});

test('ensureState creates state.json once and never clobbers existing keys', () => {
  const root = tmpDir();
  const s = project.ensureState(root, 1000);
  assert.deepEqual(s, { renderDir: 'render', lastExportSeen: 1000, sequences: {} });
  project.updateState(root, { sequences: { a: { name: 'A' } } });
  project.updatePanelState(root, { claudeSessionId: 'abc' });
  const again = project.ensureState(root, 9999);
  assert.equal(again.lastExportSeen, 1000);
  assert.deepEqual(again.sequences, { a: { name: 'A' } });
  assert.equal(again.panel.claudeSessionId, 'abc');
});

test('listStyles reads estilo-* skills with their description', () => {
  const skills = tmpDir();
  fs.mkdirSync(path.join(skills, 'estilo-salon'));
  fs.writeFileSync(path.join(skills, 'estilo-salon', 'SKILL.md'), '---\nname: estilo-salon\ndescription: "Trigger: salón. Beauty reels."\n---\nbody');
  fs.mkdirSync(path.join(skills, 'estilo-generico'));
  fs.writeFileSync(path.join(skills, 'estilo-generico', 'SKILL.md'), '---\nname: estilo-generico\ndescription: Default style\n---\n');
  fs.mkdirSync(path.join(skills, 'reel-core'));
  const styles = project.listStyles(skills);
  assert.deepEqual(styles.map((s) => s.name), ['estilo-generico', 'estilo-salon']);
  assert.equal(styles[1].description, 'Trigger: salón. Beauty reels.');
});
