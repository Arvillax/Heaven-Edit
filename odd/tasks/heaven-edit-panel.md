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
| T1 | S2, S8 | inline | done, verifier PASS | 0e9858b, ce18d69 |
| T2 | S5 | inline | done | 50bc6cf, 913be10 |
| T3 | S3 | inline | done | 2960cb3, 913be10 |
| T4 | S6 | inline | done | 08d33d1, 913be10 |
| T5 | S4, S7 | inline | done | 913be10 |
| T6 | S9 | inline | done (edits live in ~/.claude/skills, outside this repo) | — |

Route evidence: no Writer trigger (units share `panel/js/ui/app.js` and `index.html`; parent writes inline following this logbook). T1 Risk: item 3 (protocol consumed by the MCP server) + item 5 (installs extension) → own commit + independent verifier.

## Log
- L1 (2026-11-27) User request: "mira todas las herramientas que usamos para editar  unelo todo  incluso la retroalimentacion para realizar hacerlo un solo plugin de premier que conecte con claude con una interfaz super intuitiva para el uso mas un panel de descripcion de proyecto para estar conecatado contigo claudio"
- L2 (2026-11-27) User: bridge → "Absorberlo (Recommended)". Plan approved.
- L3 (2026-11-27) User: "por cierto el repo es este de github https://github.com/Arvillax/Heaven-Edit.git y continua". Repo was empty; cloned, branch created.
- L4 Decisions: CEP Node loads `panel/js/core/*.js` (CommonJS, DOM-free, unit-tested with node --test); no ScriptPath/host.jsx — every ExtendScript call goes through the one eval queue. Claude runs per turn as `node <npm>/@anthropic-ai/claude-code/cli.js -p --output-format stream-json --verbose --include-partial-messages --resume <id>` (no shell; prompt on stdin). CEP loads any folder with `CSXS/manifest.xml`, so renaming MCPBridgeCEP does not disable it: install moves it to `%APPDATA%\Adobe\CEP\extensions-disabled\`. The MCP server's `get_capabilities` then reports cep "not_detected" (informational only; transport uses the heartbeat).
- L5 (2026-11-27) Evidence: node --test 33/33 pass; prelude identical to MCPBridgeCEP 1.2.11; real health checks on this machine all OK (ffmpeg 9.0.1, Python 3.12.10 + faster-whisper, Node 26.5.0, higgsfield 1.2.2, Claude Code 2.1.81); real claude -p turn through runTurn streams session/assistantText/result. Browser preview (tests/tools/preview.html) exercised every tab: chat turn with tool lines, reply chips, permission card, brief autosave + projects.json registration + state.json panel keys, HE: marker note, lesson confirm (only that line changed), health list. Preview caught a TDZ crash (currentTab) and health.js cmd quoting; both fixed.
- L6 Blocker for live chat: the Claude Code CLI login on this machine is expired (401 OAuth). User must run claude then /login once. The panel shows a login card for this.
- L7 Not covered by automated tests: CEP runtime itself (Premiere loading the panel), window.cep.fs dialogs, markers in a real sequence. Covered by the install + manual check.
- L8 (2026-11-27) Independent verifier: S2 PASS, S8 PASS, no blockers. End-to-end probe with the real adobe-premiere-pro-mcp 1.2.11 PremiereProBridge: normal, EvalScript error, Error prefix, validator rejection, 3 concurrent calls (max in flight 1), heartbeat accepted. Advisories fixed in ce18d69 (UI callback wedge with RED test, bridge isolated from UI module load errors, ping only while started, install/uninstall refuse while Premiere runs). Remaining advisories: timestamped MCPBridgeCEP backups are not auto-restored; get_capabilities reports cep not_detected after the move.
- L9 Pending: install (Premiere was open, script refuses), CLI /login, live check in Premiere, push/PR (user decision).
- L10 (2026-11-28) User: "mira creo que em equivoque era como una extension" → CEP extension confirmed, no UXP. Disk check: never installed (installer denied to Claude twice by the auto mode classifier; the user must run it). Project moved to Documents/dev/Heaven-Edit.
- L11 Fixed before install, RED first (3 failing, then 37/37): Premiere version lost because CSInterface.getHostEnvironment() already returns an object (mock hid it); default allow-list included python/node/npx/find/Agent, so spending was not really gated; permission card now states the rule scope; install.ps1 checks the copy before moving MCP Bridge. Preview rechecked on a fresh origin: no console errors. The earlier v=4 preview check was not conclusive (possible cached app.js).
