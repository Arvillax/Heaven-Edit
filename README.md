# Heaven Edit

One Premiere Pro panel that puts the whole Heaven Edit workflow next to the timeline: chat with Claude (the `heaven-edit` director), describe the project, leave feedback, and keep Claude's control of Premiere running. It replaces the separate MCP Bridge (CEP) panel.

## What's inside

| Tab | What it does |
|---|---|
| **Claude** | Chat with Claude Code running the `heaven-edit` skill in your project folder. One-click actions (cut against script, make it dynamic, stock, captions, sync and learn, export draft), a phase stepper, buttons for numbered choices, and cards to allow a tool or to fix the login. |
| **Proyecto** | The project description Claude reads before every task: client, editing style (`estilo-*`), platform, format, goal, script, brand colors, logo, end card, music, references, notes. Saved automatically to `<project>/.heaven-edit/brief.json` and `brief.md`. |
| **Feedback** | Notes at the playhead (saved as `HE: <tag>` sequence markers), the latest diff of your manual edits, the lesson ledger of the active style with Confirm / Reject, and a banner when a new export appears. |
| **Estado** | The MCP bridge (status, folder, queue, diagnostics), Premiere version advice, tool health (ffmpeg, Python + faster-whisper, Node, Higgsfield CLI, Claude Code) and Claude permissions. |

## How it connects

```
Claude Code (this or any session) ──MCP──> adobe-premiere-pro-mcp ──files──> Heaven Edit panel ──evalScript──> Premiere
Heaven Edit panel ──spawns──> claude -p (stream-json, --resume) ──skills / agents / MCP──> your project
```

- The bridge speaks the same file protocol as MCP Bridge (CEP): `command-<id>.json` → `response-<id>.json` and `bridge-heartbeat.json` in `%TEMP%\premiere-mcp-bridge`. The npm server needs no change.
- Every ExtendScript call (MCP commands, panel reads, markers) goes through one single-flight queue: two concurrent `evalScript` calls wedge CEP.
- Chat turns run the installed Claude Code CLI with your own login. Tools outside the allow-list are denied, and the panel asks you before enabling them.

## Claude toolkit (skills, agents, hook)

`toolkit/` holds everything Claude Code needs to run Heaven Edit: the director and labor skills
(`toolkit/skills/`), the four worker agents (`toolkit/agents/`) and config templates for the MCP servers and
the export-watch hook (`toolkit/config/`). Client names were removed from the lesson files, and machine paths
are written as `<RESOURCES_ROOT>` / `<CLIENTS_ROOT>`.

To set up a new machine, open Claude Code in a clone of this repo and say:
**"Read INSTALL-AI.md and install Heaven Edit."** [INSTALL-AI.md](INSTALL-AI.md) walks the agent through
the prerequisites, Engram, the Premiere MCP, Higgsfield, the Remotion skills, the toolkit copy, the hook and
this panel, with a check after each step.

## Install (Windows)

Requirements: Premiere Pro 2024+ (26.5.3 recommended), Node.js, Claude Code (`npm install -g @anthropic-ai/claude-code`, logged in), and the `adobe-premiere-pro-mcp` server registered in Claude Code.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

Then restart Premiere and open **Window › Extensions › Heaven Edit**. `-Link` installs a junction for development. `scripts\uninstall.ps1` removes the panel and restores MCP Bridge (CEP).

## Develop

```powershell
npm test
```

```powershell
npm run check:prelude
```

`tests/tools/preview.html` runs the real panel code in a browser with an in-memory disk, a fake Premiere and a recorded Claude stream. Serve the repo root (for example `python -m http.server 8765`) and open `/tests/tools/preview.html`.

## Credits

The bridge is ported from MCP Bridge (CEP) in [adobe-premiere-pro-mcp](https://github.com/hetpatel-11/Adobe_Premiere_Pro_MCP) (MIT). See `panel/NOTICE.md`.
