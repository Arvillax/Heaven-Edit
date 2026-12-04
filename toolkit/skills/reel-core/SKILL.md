---
name: reel-core
description: "Trigger: loaded by heaven-edit and its labor skills. Shared rules for video editing: Premiere MCP pitfalls, shared resources and storage, and the learning loop (snapshots, diff, lessons, export hook)."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Shared base for every Heaven Edit labor. Load it before touching Premiere, storing assets, or syncing/learning from the user's edits.

## Hard Rules
- Premiere: read back after every write; one writer at a time (only the director writes); never `export_as_fcp_xml` (modal hangs Premiere). Pitfalls: `references/mcp-gotchas.md`.
- Storage: only new SFX go to `<RESOURCES_ROOT>\SFX\<category>`; stock, songs, images and sequences stay in the project. Ask before saving anything else to Recursos (`references/assets.md`).
- Never edit original sequences; drafts get new names.
- Snapshot after every write batch; sync before working on an existing sequence (`references/learning.md`).

## Execution Steps
1. Locate the project root and its folders (`references/assets.md`); register it in `state/projects.json`.
2. Sync and learn when the hook reports a new export or the request is about an existing sequence.
3. Snapshot after writes; update `<root>/.heaven-edit/state.json`.

## Output Contract
- Sync: "Aprendí: …" (2–4 lines), markers handled, ledgers updated in the active style.

## References
- references/mcp-gotchas.md — Premiere MCP pitfalls and fixes
- references/assets.md — project layout, `<RESOURCES_ROOT>`, storage rules, business name
- references/learning.md — snapshots, diff → lessons, promotion, new areas
- scripts/seq_diff.py, export_watch.py (UserPromptSubmit hook), lumetri_summary.mjs, lut_index.py
