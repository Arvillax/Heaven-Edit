/* Heaven Edit panel UI. Plain script (CEP mixed context): Node modules are loaded with require(). */
(function () {
  'use strict';

  // ---------- dependencies ----------
  function loadDeps() {
    if (window.HE_DEPS) return window.HE_DEPS; // browser preview harness
    if (typeof require !== 'function') return null;
    const path = require('path');
    const cs = new CSInterface();
    const root = cs.getSystemPath(SystemPath.EXTENSION);
    const core = (n) => require(path.join(root, 'js', 'core', n));
    // The bridge modules load first and alone: a broken UI module must not take down the MCP bridge.
    const deps = {
      fs: require('fs'),
      path,
      os: require('os'),
      cs,
      cep: window.cep,
      extensionRoot: root,
      evalQueue: core('evalQueue.js'),
      bridge: core('bridge.js'),
    };
    try {
      deps.project = core('project.js');
      deps.claude = core('claude.js');
      deps.feedback = core('feedback.js');
      deps.health = core('health.js');
    } catch (e) {
      deps.loadError = e;
    }
    return deps;
  }

  const D = loadDeps();
  if (!D) {
    document.body.innerHTML = '<div class="outside">Abrí este panel dentro de Premiere Pro: Ventana › Extensiones › Heaven Edit.</div>';
    return;
  }
  const { fs, path, os } = D;

  // ---------- tiny DOM helpers ----------
  const $ = (id) => document.getElementById(id);
  function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else if (k === 'value') el.value = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (let i = 2; i < arguments.length; i++) {
      const c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach((x) => x != null && el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x));
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }
  /** Minimal markdown: paragraphs, lists, **bold**, `code`. */
  function md(text) {
    const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    const out = [];
    let list = null;
    for (const raw of String(text).split(/\r?\n/)) {
      const ul = /^\s*[-*]\s+(.*)$/.exec(raw);
      const ol = /^\s*\d{1,2}[.)]\s+(.*)$/.exec(raw);
      if (ul || ol) {
        const type = ul ? 'ul' : 'ol';
        if (!list || list.type !== type) {
          if (list) out.push('</' + list.type + '>');
          list = { type };
          out.push('<' + type + '>');
        }
        out.push('<li>' + inline((ul || ol)[1]) + '</li>');
        continue;
      }
      if (list) {
        out.push('</' + list.type + '>');
        list = null;
      }
      if (raw.trim()) out.push('<p>' + inline(raw) + '</p>');
    }
    if (list) out.push('</' + list.type + '>');
    return out.join('');
  }
  function debounce(fn, ms) {
    let t;
    return function () {
      clearTimeout(t);
      const args = arguments;
      t = setTimeout(() => fn.apply(null, args), ms);
    };
  }
  function copyText(text) {
    const ta = h('textarea', { value: text });
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {
      /* ignore */
    }
    ta.remove();
  }

  let currentTab = 'claude';
  const logLines = [];
  function log(text) {
    logLines.push('[' + new Date().toLocaleTimeString() + '] ' + text);
    if (logLines.length > 200) logLines.shift();
    console.log('[HeavenEdit] ' + text);
  }

  // ---------- one eval queue for everything; the bridge starts before any UI code ----------
  const queue = D.evalQueue.createEvalQueue({
    evalScript: (script, cb) => D.cs.evalScript(script, cb),
    prelude: D.bridge.EXTENDSCRIPT_COMPAT_HELPERS,
  });
  const bridge = D.bridge.createBridge({ queue, log, onChange: () => renderBridgeStatus() });
  bridge.start();
  let lastPing = 0;
  setInterval(() => {
    bridge.tick();
    const now = Date.now();
    if (bridge.status().started && now - lastPing > 2000 && !queue.isBusy()) {
      lastPing = now;
      queue.ping();
    }
  }, 250);

  if (D.loadError) {
    document.body.innerHTML = '<div class="outside">El puente MCP sigue activo, pero la interfaz no cargó:<br><code></code><br>Reinstalá el panel con scripts/install.ps1.</div>';
    document.querySelector('.outside code').textContent = D.loadError.message;
    return;
  }

  // ---------- settings (global, per machine) ----------
  const settingsFile = path.join(os.homedir(), '.heaven-edit', 'panel-settings.json');
  const settings = Object.assign({ permissionMode: 'default', extraAllowedTools: [], lastTab: 'claude', roots: {} }, D.project.readJson(settingsFile, {}) || {});
  function saveSettings() {
    try {
      D.project.writeFileAtomic(settingsFile, JSON.stringify(settings, null, 2));
    } catch (e) {
      log('No pude guardar la configuración: ' + e.message);
    }
  }

  let hostEnv = null;
  try {
    hostEnv = D.cs.getHostEnvironment();
  } catch (e) {
    hostEnv = null;
  }

  // ---------- project tracking ----------
  const app = {
    prproj: '',
    root: null,
    projectName: '',
    sequence: null,
    brief: D.project.normalizeBrief({}),
    state: null,
    chat: [],
    sessionId: null,
    busy: false,
    turn: null,
    pendingExports: [],
  };

  const PROJECT_INFO = [
    '(function(){',
    '  var r = { path: "", name: "", seqName: "", seqId: "" };',
    '  try { if (app.project) { r.path = app.project.path || ""; r.name = app.project.name || ""; } } catch (e) {}',
    '  try { var s = app.project.activeSequence; if (s) { r.seqName = s.name; r.seqId = s.sequenceID; } } catch (e) {}',
    '  return JSON.stringify(r);',
    '})();',
  ].join('\n');

  function refreshProject() {
    if (queue.isBusy()) return;
    queue
      .run(PROJECT_INFO, { label: 'project info' })
      .then((info) => {
        if (!info || typeof info !== 'object') return;
        app.sequence = info.seqName ? { name: info.seqName, id: info.seqId } : null;
        if (info.path !== app.prproj) onProjectChanged(info.path, info.name);
        renderHeader();
      })
      .catch(() => {});
  }

  function onProjectChanged(prproj, name) {
    app.prproj = prproj;
    app.projectName = name || '';
    app.root = prproj ? settings.roots[prproj] || D.project.resolveProjectRoot(prproj) : null;
    loadProjectData();
    renderAll();
  }

  function loadProjectData() {
    if (!app.root) {
      app.brief = D.project.normalizeBrief({});
      app.state = null;
      app.chat = [];
      app.sessionId = null;
      return;
    }
    app.brief = D.project.loadBrief(app.root);
    app.state = D.project.readState(app.root);
    app.sessionId = (app.state && app.state.panel && app.state.panel.claudeSessionId) || null;
    app.chat = D.project.readJson(chatFile(), []) || [];
  }

  function chatFile() {
    return app.root ? path.join(app.root, '.heaven-edit', 'panel-chat.json') : null;
  }
  const saveChat = debounce(() => {
    if (!app.root) return;
    try {
      D.project.writeFileAtomic(chatFile(), JSON.stringify(app.chat.slice(-200)));
    } catch (e) {
      log('No pude guardar el chat: ' + e.message);
    }
  }, 600);

  /** Makes sure .heaven-edit exists and the project is registered for export learning. */
  function ensureProjectWired() {
    if (!app.root) return;
    app.state = D.project.ensureState(app.root);
    try {
      D.project.registerProject(D.project.registryPath(), app.root);
    } catch (e) {
      log('No pude registrar el proyecto: ' + e.message);
    }
  }

  function setSession(id) {
    app.sessionId = id;
    if (app.root) {
      ensureProjectWired();
      app.state = D.project.updatePanelState(app.root, { claudeSessionId: id });
    }
  }

  function setPhase(phase) {
    if (!app.root) return;
    ensureProjectWired();
    app.state = D.project.updatePanelState(app.root, { phase });
    renderStepper();
  }

  // ---------- header / tabs ----------
  function renderHeader() {
    const seq = app.sequence ? ' · ' + app.sequence.name : '';
    $('projectName').textContent = app.projectName ? app.projectName.replace(/\.prproj$/i, '') + seq : 'Sin proyecto abierto';
    $('projectName').title = app.root || '';
  }

  function renderBridgeStatus() {
    const ok = queue.lastOkAt && Date.now() - queue.lastOkAt < 8000;
    $('bridgeDot').className = 'dot ' + (queue.isBusy() ? 'busy' : ok ? 'ok' : 'err');
    if (currentTab === 'estado') renderEstadoLive();
  }
  setInterval(renderBridgeStatus, 1500);

  function showTab(name) {
    currentTab = name;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
    if (name === 'feedback') renderFeedback();
    if (name === 'estado') renderEstado();
    settings.lastTab = name;
    saveSettings();
  }
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));

  // ---------- CLAUDE tab ----------
  const PHASES = [
    { id: 'cut', label: 'Corte' },
    { id: 'plan', label: 'Plan' },
    { id: 'media', label: 'Stock / IA / Subs' },
    { id: 'assembly', label: 'Armado' },
    { id: 'export', label: 'Export' },
    { id: 'learn', label: 'Aprender' },
  ];

  function renderStepper() {
    const current = (app.state && app.state.panel && app.state.panel.phase) || '';
    const idx = PHASES.findIndex((p) => p.id === current);
    const el = $('stepper');
    el.innerHTML = '';
    PHASES.forEach((p, i) => {
      el.appendChild(h('div', { class: 'step' + (i < idx ? ' done' : '') + (i === idx ? ' current' : ''), title: 'Marcar fase: ' + p.label, onclick: () => setPhase(p.id), text: p.label }));
    });
  }

  function seqLine() {
    return app.sequence ? 'Secuencia activa: "' + app.sequence.name + '". ' : '';
  }

  const QUICK_ACTIONS = [
    { ico: '✂', label: 'Cortar contra guion', phase: 'cut', prompt: () => seqLine() + 'Cortá las tomas crudas contra el guion del brief (fase de corte de heaven-edit). Mostrame la lista de cortes para aprobar antes de tocar el timeline.' },
    { ico: '⚡', label: 'Hacelo dinámico', phase: 'plan', prompt: () => seqLine() + 'Hacelo dinámico según el estilo del brief: planificá stock, Higgsfield, subtítulos, motion, música y SFX, y pedime aprobación en cada paso que cueste o cambie el corte.' },
    { ico: '🎞', label: 'Buscar stocks', phase: 'media', prompt: () => seqLine() + 'Buscá stock en Envato para las líneas del guion que necesitan B-roll y mostrame la hoja de candidatos numerada para elegir.' },
    { ico: '💬', label: 'Subtítulos', phase: 'media', prompt: () => seqLine() + 'Armá los subtítulos (y el CTA si corresponde) en Remotion con el estilo del brief y colocalos en la secuencia.' },
    { ico: '🔁', label: 'Sync y aprender', phase: 'learn', prompt: () => seqLine() + 'Sincronizá y aprendé: leé mis marcadores "HE:", compará con el último snapshot y decime en pocas líneas qué aprendiste.' },
    { ico: '⬆', label: 'Exportar draft', phase: 'export', prompt: () => seqLine() + 'Exportá un nuevo draft con los checks de calidad (loudness, black frames, decode) y tomá el snapshot.' },
  ];

  function renderQuickActions() {
    const el = $('quickActions');
    el.innerHTML = '';
    // Big grid on an empty chat; a compact strip once the conversation is going.
    el.classList.toggle('compact', app.chat.length > 0);
    for (const a of QUICK_ACTIONS) {
      el.appendChild(
        h('button', { class: 'action', disabled: app.busy, title: a.prompt(), onclick: () => { setPhase(a.phase); send(a.prompt()); } },
          h('span', { class: 'ico', text: a.ico }), h('span', { class: 'lbl', text: a.label }))
      );
    }
  }

  function pushChat(entry) {
    app.chat.push(entry);
    saveChat();
    return entry;
  }

  function renderChat() {
    const el = $('chat');
    el.innerHTML = '';
    if (!app.chat.length) {
      el.appendChild(
        h('div', { class: 'empty' },
          h('div', { text: app.root ? 'Hola. Contame qué querés hacer con este proyecto o usá un botón de arriba.' : 'Abrí un proyecto en Premiere para empezar.' }),
          app.root && !app.brief.client ? h('div', { class: 'hint', style: 'margin-top:6px' }, 'Tip: completá la pestaña ', h('b', { text: 'Proyecto' }), ' para que Claude sepa cliente, estilo y guion.') : null)
      );
    }
    // Reply chips belong to the last assistant message when only meta/permission cards follow it.
    let chipsAt = -1;
    for (let i = app.chat.length - 1; i >= 0; i--) {
      if (app.chat[i].kind === 'meta' || app.chat[i].kind === 'permission') continue;
      if (app.chat[i].kind === 'assistant') chipsAt = i;
      break;
    }
    app.chat.forEach((m, i) => el.appendChild(renderEntry(m, i === chipsAt)));
    el.scrollTop = el.scrollHeight;
  }

  function renderEntry(m, isLast) {
    switch (m.kind) {
      case 'user':
        return h('div', { class: 'msg user' }, h('div', { class: 'bubble', text: m.text }));
      case 'assistant': {
        const wrap = h('div', null, h('div', { class: 'msg assistant' }, h('div', { class: 'bubble', html: md(m.text) })));
        if (isLast && !app.busy) {
          const r = D.claude.extractReplies(m.text);
          if (r.question) {
            const chips = h('div', { class: 'replies' });
            if (r.options.length) r.options.forEach((o) => chips.appendChild(h('button', { class: 'chip', text: o.reply + '. ' + o.label, onclick: () => send(o.reply) })));
            else {
              chips.appendChild(h('button', { class: 'chip', text: 'Sí, dale', onclick: () => send('Sí, dale.') }));
              chips.appendChild(h('button', { class: 'chip', text: 'No', onclick: () => send('No.') }));
            }
            wrap.appendChild(chips);
          }
        }
        return wrap;
      }
      case 'tool':
        return h('div', { class: 'tool' + (m.isError ? ' err' : ''), title: m.preview || '', text: m.text });
      case 'meta':
        return h('div', { class: 'meta', text: m.text });
      case 'permission': {
        const done = m.resolved;
        return h('div', { class: 'notice info' },
          h('div', { class: 'title', text: 'Claude pidió usar una herramienta' }),
          h('div', null, h('code', { text: m.rule })),
          m.detail ? h('div', { class: 'hint', text: m.detail }) : null,
          done ? null : h('div', { class: 'hint', text: D.claude.ruleScope(m.rule) }),
          done ? h('div', { class: 'hint', text: done }) : h('div', { class: 'row' },
            h('button', { class: 'btn primary small', text: 'Permitir y reintentar', onclick: () => allowTool(m) }),
            h('button', { class: 'btn small', text: 'Solo esta vez no', onclick: () => { m.resolved = 'No permitido.'; saveChat(); renderChat(); } })));
      }
      case 'auth':
        return h('div', { class: 'notice warn' },
          h('div', { class: 'title', text: 'Claude Code necesita que inicies sesión' }),
          h('div', null, 'Abrí una terminal, corré ', h('code', { text: 'claude' }), ' y escribí ', h('code', { text: '/login' }), '. Después volvé a enviar el mensaje.'),
          h('div', { class: 'row' }, h('button', { class: 'btn small', text: 'Copiar "claude"', onclick: () => copyText('claude') })));
      case 'error':
        return h('div', { class: 'notice err' }, h('div', { class: 'title', text: 'Algo falló' }), h('div', { class: 'mono', text: m.text }));
      default:
        return h('div');
    }
  }

  function allowTool(entry) {
    if (settings.extraAllowedTools.indexOf(entry.rule) < 0) settings.extraAllowedTools.push(entry.rule);
    saveSettings();
    entry.resolved = 'Permitido: ' + entry.rule;
    saveChat();
    send('Te habilité `' + entry.rule + '`. Reintentá lo que estabas haciendo.');
  }

  function setBusy(busy) {
    app.busy = busy;
    $('typing').classList.toggle('show', busy);
    $('send').disabled = busy;
    $('stopTurn').hidden = !busy;
    $('claudeDot').className = 'dot ' + (busy ? 'busy' : app.cli ? 'ok' : 'err');
    renderQuickActions();
  }

  app.cli = D.claude.findCli();

  function send(text, retried) {
    text = String(text || '').trim();
    if (!text || app.busy) return;
    if (!app.cli) {
      pushChat({ kind: 'error', text: 'No encontré Claude Code. Instalalo con: npm install -g @anthropic-ai/claude-code' });
      renderChat();
      return;
    }
    if (!retried) pushChat({ kind: 'user', text });
    $('prompt').value = '';
    setBusy(true);
    renderChat();

    const chatEl = $('chat');
    let bubble = null; // live assistant entry
    let bubbleEl = null;
    const startSession = app.sessionId;

    function liveBubble() {
      if (!bubble) {
        bubble = pushChat({ kind: 'assistant', text: '' });
        const node = h('div', { class: 'msg assistant' }, (bubbleEl = h('div', { class: 'bubble' })));
        chatEl.appendChild(node);
      }
      return bubble;
    }
    function appendNode(entry) {
      chatEl.appendChild(renderEntry(entry, false));
      chatEl.scrollTop = chatEl.scrollHeight;
    }

    const tools = {};
    let sawResult = false;
    let needsFreshSession = false;

    const onEvent = (e) => {
      switch (e.kind) {
        case 'session':
          if (e.sessionId && e.sessionId !== app.sessionId) setSession(e.sessionId);
          break;
        case 'delta':
          liveBubble().text += e.text;
          bubbleEl.innerHTML = md(bubble.text);
          chatEl.scrollTop = chatEl.scrollHeight;
          break;
        case 'assistantText': {
          const hadBubble = !!bubble;
          const live = liveBubble();
          // Streamed text is replaced by the final block; unstreamed text is appended.
          live.text = e.streamed && hadBubble ? e.text : (live.text ? live.text + '\n\n' : '') + e.text;
          bubbleEl.innerHTML = md(live.text);
          saveChat();
          break;
        }
        case 'tool': {
          bubble = null;
          const entry = pushChat({ kind: 'tool', text: e.summary });
          tools[e.id] = entry;
          appendNode(entry);
          break;
        }
        case 'toolResult':
          if (tools[e.id] && e.isError) {
            tools[e.id].isError = true;
            tools[e.id].preview = e.preview;
          }
          break;
        case 'result': {
          sawResult = true;
          if (e.sessionId) setSession(e.sessionId);
          if (e.authError) {
            // The CLI also echoes the raw 401 as assistant text; the login card replaces it.
            const last = app.chat[app.chat.length - 1];
            if (last && last.kind === 'assistant' && last.text.trim() === e.text.trim()) app.chat.pop();
            pushChat({ kind: 'auth' });
          }
          else if (!e.ok && /No conversation found/i.test(e.text) && startSession && !retried) needsFreshSession = true;
          else if (!e.ok) pushChat({ kind: 'error', text: e.text || e.subtype || 'Error' });
          for (const d of e.denials || []) {
            pushChat({ kind: 'permission', rule: d.rule, detail: d.input && (d.input.command || d.input.url || d.input.file_path) ? String(d.input.command || d.input.url || d.input.file_path).slice(0, 160) : '' });
          }
          const bits = [];
          if (e.durationMs) bits.push(Math.round(e.durationMs / 1000) + ' s');
          if (e.costUsd) bits.push('US$ ' + e.costUsd.toFixed(2));
          if (bits.length) pushChat({ kind: 'meta', text: bits.join(' · ') });
          break;
        }
        case 'error':
          if (!sawResult) pushChat({ kind: 'error', text: e.text });
          break;
        default:
          break;
      }
    };

    app.turn = D.claude.runTurn({
      cli: app.cli,
      cwd: app.root || os.homedir(),
      prompt: text,
      sessionId: app.sessionId,
      systemPrompt: D.claude.systemPrompt({ root: app.root ? app.root.replace(/\\/g, '/') : null, hasBrief: !!(app.root && fs.existsSync(path.join(app.root, '.heaven-edit', 'brief.md'))) }),
      allowedTools: D.claude.DEFAULT_ALLOWED_TOOLS.concat(settings.extraAllowedTools),
      permissionMode: settings.permissionMode,
      onEvent,
    });
    app.turn.done.then((code) => {
      app.turn = null;
      setBusy(false);
      if (needsFreshSession) {
        setSession(null);
        send(text, true);
        return;
      }
      if (!sawResult && code !== 0 && code !== null) pushChat({ kind: 'error', text: 'Claude terminó con código ' + code + '.' });
      saveChat();
      renderChat();
    });
  }

  $('send').addEventListener('click', () => send($('prompt').value));
  $('prompt').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      send($('prompt').value);
    }
  });
  $('stopTurn').addEventListener('click', () => {
    if (app.turn) app.turn.kill();
    pushChat({ kind: 'meta', text: 'Detenido por vos.' });
  });
  $('newChat').addEventListener('click', () => {
    if (app.busy) return;
    setSession(null);
    app.chat = [];
    saveChat();
    renderChat();
  });

  // ---------- PROYECTO tab ----------
  const FIELDS = [
    { key: 'client', label: 'Cliente', placeholder: 'Demo Studio' },
    { key: 'area', label: 'Estilo de edición', type: 'style' },
    { key: 'platform', label: 'Plataforma', placeholder: 'Instagram Reel, TikTok, YouTube…' },
    { key: 'format', label: 'Formato', placeholder: '1080x1920 · 30 fps · 30–45 s' },
    { key: 'goal', label: 'Objetivo del video', type: 'area', placeholder: '¿Qué tiene que lograr? (vender un servicio, recap del evento…)' },
    { key: 'audience', label: 'Público', placeholder: 'Mujeres 20–35, Tegucigalpa' },
    { key: 'script', label: 'Guion', type: 'area', rows: 7, placeholder: 'Pegá el guion acá. Claude corta las tomas contra esto.' },
    { key: 'brandColors', label: 'Colores de marca', type: 'colors' },
    { key: 'logoPath', label: 'Logo', type: 'file' },
    { key: 'endCardPath', label: 'End card / fondo de cierre', type: 'file' },
    { key: 'music', label: 'Música', type: 'area', placeholder: 'Género, energía, canciones a evitar…' },
    { key: 'deadline', label: 'Entrega', placeholder: 'viernes 5 pm' },
    { key: 'references', label: 'Referencias', type: 'area', placeholder: 'Links a reels que te gustan' },
    { key: 'notes', label: 'Notas para Claude', type: 'area', placeholder: 'Todo lo que Claude tenga que saber de este proyecto.' },
  ];

  const saveBrief = debounce(() => {
    if (!app.root) return;
    try {
      ensureProjectWired();
      app.brief = D.project.saveBrief(app.root, app.brief);
      const s = $('briefSaved');
      if (s) {
        s.classList.add('show');
        setTimeout(() => s.classList.remove('show'), 1500);
      }
    } catch (e) {
      log('No pude guardar el brief: ' + e.message);
    }
  }, 700);

  function pickFile(cb, folder) {
    try {
      const r = D.cep.fs.showOpenDialogEx(false, !!folder, folder ? 'Elegí la carpeta' : 'Elegí un archivo', app.root || '');
      if (r && r.data && r.data[0]) cb(r.data[0]);
    } catch (e) {
      log('Diálogo no disponible: ' + e.message);
    }
  }

  function renderBrief() {
    const el = $('briefForm');
    el.innerHTML = '';
    if (!app.root) {
      el.appendChild(h('div', { class: 'empty', text: 'Abrí o guardá un proyecto en Premiere para describirlo.' }));
      return;
    }
    el.appendChild(
      h('div', { class: 'card' },
        h('div', { class: 'row' }, h('h3', { class: 'grow', style: 'margin:0', text: 'Descripción del proyecto' }), h('span', { class: 'saved', id: 'briefSaved', text: 'Guardado ✓' })),
        h('div', { class: 'hint', style: 'margin:6px 0 2px' }, 'Claude lee esto antes de cada tarea (', h('code', { text: '.heaven-edit/brief.md' }), '). Se guarda solo.'),
        h('div', { class: 'row', style: 'margin-top:8px' },
          h('div', { class: 'grow mono', style: 'font-size:11px;color:#999;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', title: app.root, text: app.root }),
          h('button', { class: 'btn small', text: 'Cambiar carpeta', onclick: () => pickFile((dir) => { settings.roots[app.prproj] = dir; saveSettings(); app.root = dir; loadProjectData(); renderAll(); }, true) })))
    );
    const card = h('div', { class: 'card' });
    const styles = D.project.listStyles();
    for (const f of FIELDS) card.appendChild(renderField(f, styles));
    el.appendChild(card);
  }

  function renderField(f, styles) {
    const b = app.brief;
    const set = (v) => {
      b[f.key] = v;
      saveBrief();
    };
    let input;
    if (f.type === 'style') {
      input = h('select', { onchange: (e) => { set(e.target.value); renderStepper(); } },
        h('option', { value: '', text: '— Elegí un estilo —' }),
        styles.map((s) => h('option', { value: s.name, text: s.name.replace(/^estilo-/, ''), title: s.description, selected: b.area === s.name })));
      const desc = (styles.find((s) => s.name === b.area) || {}).description;
      return h('label', { class: 'field' }, h('span', { text: f.label }), input, desc ? h('div', { class: 'hint', style: 'margin-top:3px', text: desc }) : h('div', { class: 'hint', style: 'margin-top:3px', text: 'Sin estilo propio se usa estilo-generico y Claude arma uno nuevo.' }));
    }
    if (f.type === 'area') {
      input = h('textarea', { rows: f.rows || 3, placeholder: f.placeholder || '', value: b[f.key], oninput: (e) => set(e.target.value) });
    } else if (f.type === 'colors') {
      const wrap = h('div', { class: 'row', style: 'flex-wrap:wrap' });
      const draw = () => {
        wrap.innerHTML = '';
        b.brandColors.forEach((c, i) => {
          wrap.appendChild(h('span', { class: 'pill', style: 'padding:2px 4px 2px 2px' },
            h('input', { type: 'color', value: c, style: 'width:22px;height:18px;border:0;padding:0;background:none', oninput: (e) => { b.brandColors[i] = e.target.value; saveBrief(); } }),
            h('span', { class: 'mono', text: c }),
            h('button', { class: 'btn ghost small', style: 'padding:0 4px', text: '×', title: 'Quitar', onclick: (e) => { e.preventDefault(); b.brandColors.splice(i, 1); saveBrief(); draw(); } })));
        });
        wrap.appendChild(h('button', { class: 'btn small', text: '+ Color', onclick: (e) => { e.preventDefault(); b.brandColors.push('#8b6cff'); saveBrief(); draw(); } }));
      };
      draw();
      return h('div', { class: 'field' }, h('span', { style: 'display:block;font-size:11px;color:#9a9a9a;margin-bottom:3px;text-transform:uppercase', text: f.label }), wrap);
    } else if (f.type === 'file') {
      const text = h('input', { type: 'text', value: b[f.key], placeholder: 'Ruta del archivo', oninput: (e) => set(e.target.value) });
      input = h('div', { class: 'row' }, text, h('button', { class: 'btn small', text: 'Elegir…', onclick: (e) => { e.preventDefault(); pickFile((p) => { text.value = p; set(p); }); } }));
    } else {
      input = h('input', { type: 'text', placeholder: f.placeholder || '', value: b[f.key], oninput: (e) => set(e.target.value) });
    }
    return h('label', { class: 'field' }, h('span', { text: f.label }), input);
  }

  // ---------- FEEDBACK tab ----------
  const NOTE_TAGS = ['corte', 'zoom', 'color', 'audio', 'música', 'stock', 'texto', 'timing', 'otro'];
  let noteTag = 'corte';
  const notesThisSession = [];

  function addNote(text) {
    text = String(text || '').trim();
    if (!text) return;
    const name = 'HE: ' + noteTag;
    queue
      .run(D.feedback.markerScript(text, name), { label: 'add marker' })
      .then((r) => {
        if (!r || !r.ok) throw new Error((r && r.error) || 'sin respuesta');
        notesThisSession.unshift({ at: r.seconds, tag: noteTag, text, seq: r.sequence });
        renderFeedback();
      })
      .catch((e) => alert('No pude agregar la nota: ' + e.message));
  }

  function fmtTime(sec) {
    sec = Number(sec) || 0;
    const m = Math.floor(sec / 60);
    const s = (sec - m * 60).toFixed(1);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function checkExports() {
    if (!app.root) return;
    const state = D.project.readState(app.root);
    if (!state) return;
    app.state = state;
    app.pendingExports = D.feedback.newExports(app.root, state);
    const badge = $('feedbackBadge');
    badge.hidden = !app.pendingExports.length;
    badge.textContent = String(app.pendingExports.length);
  }
  setInterval(checkExports, 10000);

  function renderFeedback() {
    const el = $('feedbackView');
    el.innerHTML = '';
    if (!app.root) {
      el.appendChild(h('div', { class: 'empty', text: 'Abrí un proyecto para ver el feedback.' }));
      return;
    }

    if (app.pendingExports.length) {
      el.appendChild(h('div', { class: 'notice info' },
        h('div', { class: 'title', text: 'Nuevo export detectado' }),
        h('div', { class: 'mono', text: app.pendingExports.join(', ') }),
        h('div', { class: 'hint', text: 'Claude compara tu versión con la suya y aprende de tus cambios.' }),
        h('div', { class: 'row' }, h('button', { class: 'btn primary small', text: 'Sync y aprender', onclick: () => { showTab('claude'); setPhase('learn'); send(seqLine() + 'Detecté un export nuevo (' + app.pendingExports.join(', ') + '). Corré Sync y aprender y actualizá lastExportSeen.'); } }))));
    }

    // Note at playhead
    const ta = h('textarea', { rows: 2, placeholder: 'Ej: este zoom va más lento / acá falta un whoosh' });
    el.appendChild(h('div', { class: 'card' },
      h('h3', { text: 'Nota en el playhead' }),
      h('div', { class: 'hint', text: 'Se guarda como marcador "HE:" en la secuencia activa. Claude lo lee al sincronizar.' }),
      h('div', { class: 'tag-row' }, NOTE_TAGS.map((t) => h('button', { class: 'tag' + (t === noteTag ? ' on' : ''), text: t, onclick: () => { noteTag = t; renderFeedback(); } }))),
      ta,
      h('div', { class: 'row', style: 'margin-top:6px' },
        h('span', { class: 'grow hint', text: app.sequence ? 'En: ' + app.sequence.name : 'No hay secuencia activa' }),
        h('button', { class: 'btn primary small', text: 'Agregar nota', disabled: !app.sequence, onclick: () => addNote(ta.value) })),
      notesThisSession.length ? h('ul', { class: 'list', style: 'margin-top:8px' }, notesThisSession.slice(0, 8).map((n) => h('li', null, h('span', { class: 'mono', text: fmtTime(n.at) + ' ' }), h('b', { text: n.tag + ': ' }), n.text))) : null));

    // Last diff
    const d = D.feedback.latestDiff(app.root);
    const diffCard = h('div', { class: 'card' }, h('h3', { text: 'Tus últimos cambios' }));
    if (d) {
      const s = D.feedback.summarizeDiff(d.diff, 8);
      diffCard.appendChild(h('div', { class: 'hint', text: d.file + ' · ' + s.total + ' cambios · ' + Object.keys(s.counts).map((k) => k + ' ' + s.counts[k]).join(', ') }));
      diffCard.appendChild(h('ul', { class: 'list' }, s.items.map((t) => h('li', { text: t }))));
    } else diffCard.appendChild(h('div', { class: 'hint', text: 'Todavía no hay diffs. Aparecen después de "Sync y aprender".' }));
    el.appendChild(diffCard);

    // Lessons
    const stylesDir = D.project.skillsDir();
    const area = app.brief.area;
    const lessonsCard = h('div', { class: 'card' }, h('h3', { text: 'Lecciones aprendidas' + (area ? ' · ' + area.replace(/^estilo-/, '') : '') }));
    const file = D.feedback.lessonsFileFor(stylesDir, area);
    if (!file) lessonsCard.appendChild(h('div', { class: 'hint', text: 'Elegí un estilo en la pestaña Proyecto para ver sus lecciones.' }));
    else if (!fs.existsSync(file)) lessonsCard.appendChild(h('div', { class: 'hint', text: 'Este estilo todavía no tiene lecciones.' }));
    else {
      const lessons = D.feedback.parseLessons(fs.readFileSync(file, 'utf8'));
      if (!lessons.length) lessonsCard.appendChild(h('div', { class: 'hint', text: 'Este estilo todavía no tiene lecciones con formato de ledger.' }));
      const order = { candidate: 0, confirmed: 1, promoted: 2, rejected: 3 };
      lessons.sort((a, b) => order[a.status] - order[b.status]).forEach((l) => {
        lessonsCard.appendChild(h('div', { class: 'lesson' },
          h('div', { class: 'head' }, h('span', { class: 'status ' + l.status, text: l.status }), h('span', { text: l.type + (l.section ? ' · ' + l.section : '') + ' · visto ' + l.count + 'x' })),
          h('div', { class: 'text', text: l.rule }),
          l.status === 'candidate' || l.status === 'confirmed' ? h('div', { class: 'row' },
            l.status === 'candidate' ? h('button', { class: 'btn small', text: '✓ Confirmar', onclick: () => setLesson(file, l.line, 'confirmed') }) : null,
            h('button', { class: 'btn small danger', text: '✕ No es así', onclick: () => setLesson(file, l.line, 'rejected') })) : null));
      });
      const confirmed = lessons.filter((l) => l.status === 'confirmed').length;
      if (confirmed) {
        lessonsCard.appendChild(h('div', { class: 'row', style: 'margin-top:8px' },
          h('span', { class: 'grow hint', text: confirmed + ' confirmadas listas para promover al estilo.' }),
          h('button', { class: 'btn primary small', text: 'Promover', onclick: () => { showTab('claude'); send('Promové las lecciones confirmadas de ' + area + '/references/learned.md a sus referencias del estilo y marcalas como promoted.'); } })));
      }
    }
    el.appendChild(lessonsCard);
  }

  function setLesson(file, line, status) {
    try {
      D.feedback.updateLessonFile(file, line, status, 'user');
    } catch (e) {
      alert('No pude actualizar la lección: ' + e.message);
    }
    renderFeedback();
  }

  // ---------- ESTADO tab ----------
  let healthResults = null;
  function runHealth() {
    healthResults = 'running';
    renderEstado();
    D.health.runChecks({ cli: app.cli }).then((r) => {
      healthResults = r;
      renderEstado();
    });
  }

  function renderEstadoLive() {
    const box = $('bridgeLive');
    if (!box) return;
    const st = bridge.status();
    const qs = queue.stats();
    box.innerHTML = '';
    box.appendChild(h('div', { class: 'kv' },
      h('div', { text: 'Estado' }), h('div', { text: st.started ? 'Activo' : 'Detenido' }),
      h('div', { text: 'Carpeta' }), h('div', { class: 'mono', style: 'overflow:hidden;text-overflow:ellipsis', title: st.tempDir, text: st.tempDir }),
      h('div', { text: 'Último OK' }), h('div', { text: qs.lastOkAt ? Math.round((Date.now() - qs.lastOkAt) / 1000) + ' s atrás' : 'nunca' }),
      h('div', { text: 'Cola' }), h('div', { text: qs.busy ? 'ocupada' + (qs.current && qs.current.label ? ' (' + qs.current.label + ')' : '') + (qs.pending ? ' + ' + qs.pending : '') : 'libre' }),
      h('div', { text: 'Comandos' }), h('div', { text: qs.completed + ' ok · ' + qs.failed + ' con error' })));
    if (st.history.length) {
      box.appendChild(h('div', { class: 'history', style: 'margin-top:6px' }, st.history.slice(0, 10).map((c) => h('div', { class: c.status, text: new Date(c.at).toLocaleTimeString() + ' ' + c.status + ' ' + (c.script || '') + (c.error ? ' — ' + c.error : '') }))));
    }
  }

  function renderEstado() {
    const el = $('estadoView');
    el.innerHTML = '';
    const st = bridge.status();
    const advice = D.health.premiereAdvice(D.health.hostVersion(hostEnv));

    el.appendChild(h('div', { class: 'card' },
      h('h3', { text: 'Puente MCP (Claude ↔ Premiere)' }),
      h('div', { id: 'bridgeLive' }),
      h('div', { class: 'row', style: 'margin-top:8px;flex-wrap:wrap' },
        st.started ? h('button', { class: 'btn small', text: 'Detener puente', onclick: () => { bridge.stop(); renderEstado(); } }) : h('button', { class: 'btn primary small', text: 'Iniciar puente', onclick: () => { bridge.start(); renderEstado(); } }),
        h('button', { class: 'btn small', text: 'Diagnóstico', onclick: () => bridge.runDiagnostics(hostEnv).then((r) => alert(r.checks.map((c) => (c.success ? '✓ ' : '✕ ') + c.name).join('\n') + '\n\nReporte guardado en la carpeta del puente.')) }),
        h('button', { class: 'btn small', text: 'Cambiar carpeta', onclick: () => pickFile((dir) => { try { bridge.setTempDirectory(dir); } catch (e) { alert(e.message); } renderEstado(); }, true) })),
      h('div', { class: 'hint', style: 'margin-top:6px', text: 'Tiene que coincidir con PREMIERE_TEMP_DIR del servidor premiere-pro en Claude Code.' })));
    renderEstadoLive();

    el.appendChild(h('div', { class: 'notice ' + (advice.level === 'warn' ? 'warn' : 'info') }, h('div', { text: advice.text })));

    const checks = h('div', { class: 'card' }, h('div', { class: 'row' }, h('h3', { class: 'grow', style: 'margin:0', text: 'Herramientas' }), h('button', { class: 'btn small', text: healthResults === 'running' ? 'Revisando…' : 'Revisar', disabled: healthResults === 'running', onclick: runHealth })));
    if (Array.isArray(healthResults)) {
      healthResults.forEach((r) => checks.appendChild(h('div', { class: 'check' }, h('span', { class: 'dot ' + (r.ok ? 'ok' : 'err') }), h('span', { class: 'name', text: r.label }), h('span', { class: 'detail', title: r.detail, text: r.detail }))));
    } else if (healthResults !== 'running') checks.appendChild(h('div', { class: 'hint', style: 'margin-top:6px', text: 'Revisa ffmpeg, Python + faster-whisper, Node, Higgsfield CLI y Claude Code.' }));
    el.appendChild(checks);

    const perm = h('select', { onchange: (e) => { settings.permissionMode = e.target.value; saveSettings(); } },
      [['default', 'Preguntar (recomendado)'], ['acceptEdits', 'Aceptar ediciones de archivos'], ['auto', 'Automático']].map(([v, t]) => h('option', { value: v, text: t, selected: settings.permissionMode === v })));
    el.appendChild(h('div', { class: 'card' },
      h('h3', { text: 'Claude' }),
      h('div', { class: 'kv' },
        h('div', { text: 'CLI' }), h('div', { class: 'mono', style: 'overflow:hidden;text-overflow:ellipsis', text: app.cli ? app.cli.args[0] || app.cli.command : 'no encontrado' }),
        h('div', { text: 'Sesión' }), h('div', { class: 'mono', text: app.sessionId || 'nueva' })),
      h('label', { class: 'field', style: 'margin-top:8px' }, h('span', { text: 'Permisos' }), perm),
      h('div', { class: 'hint', text: 'Herramientas que habilitaste desde el chat:' }),
      settings.extraAllowedTools.length
        ? h('div', null, settings.extraAllowedTools.map((t, i) => h('div', { class: 'row', style: 'margin-top:4px' }, h('code', { class: 'grow', text: t }), h('button', { class: 'btn small danger', text: 'Quitar', onclick: () => { settings.extraAllowedTools.splice(i, 1); saveSettings(); renderEstado(); } }))))
        : h('div', { class: 'hint', text: 'ninguna' })));

    el.appendChild(h('div', { class: 'card' },
      h('h3', { text: 'Registro' }),
      h('div', { class: 'history', text: logLines.slice(-30).join('\n') || 'vacío', style: 'white-space:pre-wrap' }),
      h('div', { class: 'hint', style: 'margin-top:6px', text: 'Heaven Edit 0.1 · puente portado de MCP Bridge (MIT, hetpatel-11).' })));
  }

  // ---------- boot ----------
  function renderAll() {
    renderHeader();
    renderStepper();
    renderQuickActions();
    renderChat();
    renderBrief();
    checkExports();
    if (currentTab === 'feedback') renderFeedback();
    if (currentTab === 'estado') renderEstado();
  }

  setBusy(false);
  renderAll();
  showTab(settings.lastTab || 'claude');
  refreshProject();
  setInterval(refreshProject, 3000);
  log('Panel listo. Premiere ' + (D.health.hostVersion(hostEnv) || '?'));
})();
