# Heaven Edit panel
Objective: one Premiere Pro CEP panel that absorbs the MCP Bridge, talks to Claude (heaven-edit director), stores the project brief and surfaces the learning loop.
Branch: `feat/heaven-edit-panel` · Delivery: ask-on-risk · Test runner: `node --test tests/`

## Specs
- S1 "unelo todo incluso la retroalimentacion": one panel unifies the editing toolset (skills, agents, learning loop) instead of separate tools.
- S2 "un solo plugin de premier": a single Premiere panel; it absorbs MCP Bridge (user choice: "Absorberlo"), keeping the file protocol the `adobe-premiere-pro-mcp` server consumes (`command-<id>.json` → `response-<id>.json`, `bridge-heartbeat.json`, single-flight evalScript).
- S3 "que conecte con claude": the panel chats with Claude Code (CLI, heaven-edit director) from inside Premiere, with streaming, session resume, quick actions and approval/permission cards.
- S4 "una interfaz super intuitiva para el uso": tabbed dark UI matching Premiere, big quick-action buttons, phase stepper.
- S5 "un panel de descripcion de proyecto para estar conecatado contigo claudio": Proyecto tab saving `<root>/.heaven-edit/brief.json` + `brief.md`, read by Claude first; registers the root in `reel-core/state/projects.json`.
- S6 Feedback tab: note at playhead → sequence marker; lessons from `estilo-<area>/references/learned.md` with Confirm/Reject (only that line changes); latest diff summary; export watcher offering Sync y aprender.
- S7 Estado tab: bridge heartbeat/queue, Premiere version warning (27 ghost clips), tool health, diagnostics.
- S8 Install/uninstall scripts: install the panel into `%APPDATA%\Adobe\CEP\extensions\com.heaven.edit`, move MCPBridgeCEP out of the extensions folder (reversible); uninstall restores it.
- S9 Skills learn about the panel: heaven-edit reads `.heaven-edit/brief.md`; reel-core learning documents panel feedback; premiere-pro-mcp notes the bridge lives in the panel.

## Tasks
| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S2, S8 | inline | pending | |
| T2 | S5 | inline | pending | |
| T3 | S3 | inline | pending | |
| T4 | S6 | inline | pending | |
| T5 | S4, S7 | inline | pending | |
| T6 | S9 | inline | pending | |

Route evidence: no Writer trigger (units share `panel/js/ui/app.js` and `index.html`; parent writes inline following this logbook). T1 Risk: item 3 (protocol consumed by the MCP server) + item 5 (installs extension) → own commit + independent verifier.

## Log
- L1 (2026-11-27) User request: "mira todas las herramientas que usamos para editar  unelo todo  incluso la retroalimentacion para realizar hacerlo un solo plugin de premier que conecte con claude con una interfaz super intuitiva para el uso mas un panel de descripcion de proyecto para estar conecatado contigo claudio"
- L2 (2026-11-27) User: bridge → "Absorberlo (Recommended)". Plan approved.
- L3 (2026-11-27) User: "por cierto el repo es este de github https://github.com/Arvillax/Heaven-Edit.git y continua". Repo was empty; cloned, branch created.
- L4 Decisions: CEP Node loads `panel/js/core/*.js` (CommonJS, DOM-free, unit-tested with node --test); no ScriptPath/host.jsx — every ExtendScript call goes through the one eval queue. Claude runs per turn as `node <npm>/@anthropic-ai/claude-code/cli.js -p --output-format stream-json --verbose --include-partial-messages --resume <id>` (no shell; prompt on stdin). CEP loads any folder with `CSXS/manifest.xml`, so renaming MCPBridgeCEP does not disable it: install moves it to `%APPDATA%\Adobe\CEP\extensions-disabled\`. The MCP server's `get_capabilities` then reports cep "not_detected" (informational only; transport uses the heartbeat).
