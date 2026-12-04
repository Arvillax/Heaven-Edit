---
name: heaven-edit
description: "Trigger: heaven edit, editá este video, reel, short, video para un cliente, cortá, stocks, subtítulos, Higgsfield. Video-editing director: picks the style, plans, dispatches labor skills/agents in parallel, assembles in Premiere and learns."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.1"
---

## Activation Contract
Heaven Edit directs any multimedia edit (salon, restaurant, real estate, product, podcast, events…). It decides the style, plans the video, hands each labor to a skill or background agent, puts the results together in Premiere and learns from the user's own edits.

## Hard Rules
- Load `reel-core` first. The director is the ONLY Premiere writer; agents never touch Premiere.
- Style: load `estilo-<area>` matching the content; none → `estilo-generico` + a draft, and create `estilo-<area>` at the end.
- Approvals stay with the user, asked by the director one at a time: cut list, stock picks, Higgsfield cost, emojis.
- Run independent labors in parallel with background agents (`references/dispatch.md`); never two writers on the same files.
- Never edit originals; snapshot after writes; reply in the user's language, artifacts in English.
- Read the sequence before every write and run the structure check after every batch (`references/director-lessons.md` §4). Changes you did not make = the user is editing: stop and ask.
- User trims are lessons and instructions: close gaps by sliding only (no fill, no clip edits). Overlays and whooshes follow their cut; music-locked SFX stay (§3).
- Never say "done" without verifying the export: decode, loudness, black frames at edited cuts, contact sheet (§8).
- After every draft round, write what was learned into the skills (style `learned.md`, `director-lessons.md`) without being asked.

## Decision Gates
| Request | Do |
|---|---|
| existing sequence / hook "new export" | reel-core Sync and learn first |
| raw takes + script | cut-analyst → approve → build cut |
| "editá / hacelo dinámico" | parallel: envato-scout + caption-maker + higgsfield-maker; director: motion, music, SFX |
| single labor | its skill or agent only |
| user re-trimmed / "corre los clips" | §3 gap protocol via ExtendScript, then draftN+1 |
| "más overlays / que no se vea básico" | §5 stack: texture + section transitions + cut flashes + impact zoom |
| color / LUT | §6: adjustment layer, user loads the .cube, verify with frame stats |

## Execution Steps
1. Connect Premiere. Read `<root>/.heaven-edit/brief.md` when it exists (the user's project description from the Heaven Edit panel: client, style, platform, script, brand, music); it wins over guessing. Otherwise identify client, area and platform. Load style + `reel-core`.
2. Cut (if raw): `cut-analyst` → user approves → director builds `<seq> - corte guion`.
3. Plan the edit: per line, shot type (A-roll motion / stock / AI), overlays, SFX, music, end card.
4. Dispatch in parallel (background): stock brief, captions brief, Higgsfield proposals. Meanwhile assemble motion, music, SFX (`premiere-assembly`).
5. Relay agent results for approval (sheet, costs); dispatch the approved downloads/generations.
6. Place everything, export a draft, verify frames, snapshot.
7. Close: promote confirmed lessons; one line on skill changes; new area → create `estilo-<area>`.

## Output Contract
- Plan table (line → visual), what each agent is doing, approvals needed, final changes by time, draft path, manual leftovers.

## References
- references/dispatch.md — briefs for each agent, parallel/serial rules
- references/director-lessons.md — draft loop, track layout, gap protocol, ExtendScript bulk moves, overlays, color, Higgsfield, verification
- Skills: reel-core, reel-cut, envato-stock, higgsfield-broll, reel-captions, premiere-assembly, estilo-*
- Panel: Heaven Edit in Premiere (Window › Extensions › Heaven Edit; repo Arvillax/Heaven-Edit) — chat with this director, the project brief, playhead notes (`HE:` markers), lesson confirmations, and the embedded MCP bridge.
