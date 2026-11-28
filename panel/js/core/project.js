'use strict';
/**
 * Project-side state shared with the Heaven Edit skills:
 *   <root>/.heaven-edit/brief.json + brief.md   project description (new, written by the panel)
 *   <root>/.heaven-edit/state.json               {renderDir, lastExportSeen, sequences, panel}
 *   ~/.claude/skills/reel-core/state/projects.json  {"projects": ["D:/Clients/demo-client", ...]}
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const HE_DIR = '.heaven-edit';
const PREMIERE_SUBFOLDER = /^(premier|premiere|premiere pro|proyecto|proyectos|project|projects|prproj)$/i;

function skillsDir() {
  return path.join(os.homedir(), '.claude', 'skills');
}

function registryPath() {
  return path.join(skillsDir(), 'reel-core', 'state', 'projects.json');
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeFileAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const staging = file + '.part';
  fs.writeFileSync(staging, text);
  fs.renameSync(staging, file);
}

/** Project root = folder above the .prproj (reel-core/references/assets.md). */
function resolveProjectRoot(prprojPath) {
  if (!prprojPath) return null;
  const dir = path.dirname(path.resolve(prprojPath));
  const parent = path.dirname(dir);
  if (fs.existsSync(path.join(dir, HE_DIR))) return dir;
  if (parent !== dir && fs.existsSync(path.join(parent, HE_DIR))) return parent;
  if (PREMIERE_SUBFOLDER.test(path.basename(dir)) && parent !== dir) return parent;
  return dir;
}

const BRIEF_DEFAULTS = {
  client: '',
  area: '',
  platform: '',
  format: '',
  goal: '',
  audience: '',
  script: '',
  brandColors: [],
  logoPath: '',
  endCardPath: '',
  music: '',
  deadline: '',
  references: '',
  notes: '',
};

function normalizeBrief(raw) {
  const brief = Object.assign({}, BRIEF_DEFAULTS, raw || {});
  if (!Array.isArray(brief.brandColors)) {
    brief.brandColors = String(brief.brandColors || '')
      .split(/[\s,]+/)
      .filter(Boolean);
  }
  for (const k of Object.keys(BRIEF_DEFAULTS)) {
    if (k !== 'brandColors' && typeof brief[k] !== 'string') brief[k] = brief[k] == null ? '' : String(brief[k]);
  }
  return brief;
}

function briefToMarkdown(brief) {
  const b = normalizeBrief(brief);
  const lines = [];
  lines.push('# Project brief — ' + (b.client || 'untitled'));
  lines.push('');
  lines.push('> Written by the Heaven Edit panel in Premiere. Claude: read this before any work; it wins over guessing the client, area or platform. Edit it from the panel, not by hand.');
  lines.push('');
  const facts = [
    ['Client', b.client],
    ['Style', b.area],
    ['Platform', b.platform],
    ['Format', b.format],
    ['Audience', b.audience],
    ['Deadline', b.deadline],
    ['Brand colors', b.brandColors.join(', ')],
    ['Logo', b.logoPath],
    ['End card', b.endCardPath],
  ];
  for (const [label, value] of facts) if (value) lines.push('- ' + label + ': ' + value);
  const sections = [
    ['Goal', b.goal],
    ['Script', b.script],
    ['Music', b.music],
    ['References', b.references],
    ['Notes', b.notes],
  ];
  for (const [title, body] of sections) {
    if (!body.trim()) continue;
    lines.push('', '## ' + title, '', body.trim());
  }
  if (b.updatedAt) lines.push('', '_Updated ' + b.updatedAt + '_');
  return lines.join('\n') + '\n';
}

function loadBrief(root) {
  return normalizeBrief(readJson(path.join(root, HE_DIR, 'brief.json'), {}));
}

function saveBrief(root, brief) {
  const b = normalizeBrief(brief);
  b.updatedAt = new Date().toISOString();
  writeFileAtomic(path.join(root, HE_DIR, 'brief.json'), JSON.stringify(b, null, 2) + '\n');
  writeFileAtomic(path.join(root, HE_DIR, 'brief.md'), briefToMarkdown(b));
  return b;
}

function normalizeRoot(root) {
  return path.resolve(root).replace(/\\/g, '/').replace(/\/+$/, '');
}

/** Adds the root to projects.json (the export_watch.py registry). Returns true when added. */
function registerProject(file, root) {
  const data = readJson(file, null) || {};
  const list = Array.isArray(data.projects) ? data.projects : [];
  const clean = normalizeRoot(root);
  const key = clean.toLowerCase();
  if (list.some((p) => normalizeRoot(p).toLowerCase() === key)) return false;
  data.projects = list.concat(clean);
  writeFileAtomic(file, JSON.stringify(data, null, 2) + '\n');
  return true;
}

function statePath(root) {
  return path.join(root, HE_DIR, 'state.json');
}

function readState(root) {
  return readJson(statePath(root), null);
}

/** Creates state.json for a new project; lastExportSeen = now so old drafts do not trigger learning. */
function ensureState(root, nowSeconds) {
  const existing = readState(root);
  if (existing) return existing;
  const state = { renderDir: 'render', lastExportSeen: nowSeconds == null ? Math.floor(Date.now() / 1000) : nowSeconds, sequences: {} };
  writeFileAtomic(statePath(root), JSON.stringify(state, null, 2) + '\n');
  return state;
}

function updateState(root, patch) {
  const state = Object.assign({}, readState(root) || {}, patch);
  writeFileAtomic(statePath(root), JSON.stringify(state, null, 2) + '\n');
  return state;
}

/** Panel-only keys live under state.panel so the skills' keys are never touched. */
function updatePanelState(root, patch) {
  const state = readState(root) || {};
  state.panel = Object.assign({}, state.panel || {}, patch);
  writeFileAtomic(statePath(root), JSON.stringify(state, null, 2) + '\n');
  return state;
}

function frontmatterDescription(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return '';
  const line = m[1].split(/\r?\n/).find((l) => /^description:/.test(l));
  if (!line) return '';
  return line.replace(/^description:\s*/, '').replace(/^["']|["']$/g, '').trim();
}

/** Area styles available to the director: ~/.claude/skills/estilo-*. */
function listStyles(dir) {
  dir = dir || skillsDir();
  let names = [];
  try {
    names = fs.readdirSync(dir).filter((n) => /^estilo-/.test(n));
  } catch (e) {
    return [];
  }
  return names.sort().map((name) => {
    let description = '';
    try {
      description = frontmatterDescription(fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8'));
    } catch (e) {
      /* no SKILL.md */
    }
    return { name, description, dir: path.join(dir, name) };
  });
}

module.exports = {
  HE_DIR,
  skillsDir,
  registryPath,
  resolveProjectRoot,
  normalizeBrief,
  briefToMarkdown,
  loadBrief,
  saveBrief,
  registerProject,
  readState,
  ensureState,
  updateState,
  updatePanelState,
  listStyles,
  writeFileAtomic,
  readJson,
};
