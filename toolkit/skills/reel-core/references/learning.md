# Learning loop — snapshots, diffs, lessons

`SK=~/.claude/skills/reel-core`. Per project: `<root>/.heaven-edit/state.json` = `{renderDir, lastExportSeen, sequences:{<id>:{name,lastSnapshot}}}` and `<root>/.heaven-edit/snapshots/`. Registry of projects for the hook: `$SK/state/projects.json`.

## Snapshot (after every write batch and at task end)
1. `invoke_tool get_full_sequence_info {sequenceId}` and save the result as `<root>/.heaven-edit/snapshots/<seq-slug>-<YYYYMMDD-HHMM>.json` (never `export_as_fcp_xml`: it opens a modal and hangs Premiere).
   Compact JSON format (read by `seq_diff.py`, times in seconds): `{name, fps, duration, markers:[{in,name,comment}], tracks:{"V1":[{file,start,end,in,out,params:{scale: 50 | {kf:[[t,v],...]}}}]}}`. Fill it from `get_full_sequence_info` (structure), `get_keyframes` Escala/Posición on V1 A-roll, `get_clip_properties` scale on V2 B-roll, `list_markers`. Avoid `list_clip_effects` in snapshots (Lumetri blobs are huge); check color only when the user changed it or for a new sequence.
2. Set `sequences.<id>.lastSnapshot` to that path in `state.json` (create the entry if missing).
3. After exporting a draft yourself, also set `lastExportSeen` to the draft's mtime, so the hook only fires on the user's exports.

## Phase 0 — Sync and learn (before any request on an existing sequence)
1. `list_markers` → markers with a name/comment are instructions: do them as part of the request, report them, ask before deleting. Markers named `HE: <tag>` come from the Heaven Edit panel's Feedback tab; the tag (corte, zoom, color, audio, música, stock, texto, timing, otro) is the lesson type hint. In `learned.md`, `confirmed (user)` / `rejected (user)` may also be set from the panel: never promote a rejected lesson.
2. Save a fresh `get_full_sequence_info` result to `snapshots/<slug>-<now>-user.json`.
3. `python -I $SK/scripts/seq_diff.py <lastSnapshot> <fresh> --json <root>/.heaven-edit/diff-<now>.json`. No lastSnapshot → the fresh one is the baseline; compare against what this conversation last read, if anything.
4. Classify each change (table below). Ignore changes that are the agent's own (same values as the last write) and pure re-saves.
5. For color changes: `list_clip_effects` on 1–2 A-roll and 1 B-roll clips, save each result to a file, `node $SK/scripts/lumetri_summary.mjs <file>`; identify LUTs with `python -I $SK/scripts/lut_index.py --find "<file name>"`. Record in the active style's `estilo-<area>/references/color-learned.md`.
6. Update the active style's `estilo-<area>/references/learned.md` (or `reel-core` notes for area-agnostic lessons such as MCP gotchas): new lesson = candidate (count 1); a repeat of an existing lesson = count +1. Count ≥ 2 or user confirmation = confirmed.
7. Tell the user in 2–4 lines ("Vi que…; desde ahora…"). If a change is ambiguous (one-off fix vs preference), ask ONE question.
8. Set `lastSnapshot` to the fresh JSON and `lastExportSeen` to now.

| Change | Lesson type | Example rule |
|---|---|---|
| Source trim on A-roll / take replaced | cut | pad, prefer continuous takes |
| B-roll replaced / removed / re-framed | stock | subjects, framing, background to avoid |
| Scale / position (keyframes) on A-roll | framing | zoom pattern |
| Lumetri / LUT added or changed | color | stack per camera profile |
| Audio level / music cut | audio | levels, music structure |
| Captions re-rendered / words changed | captions | wording rules |
| Graphic, emoji, overlay added | graphics | defaults to add |
| Durations, pace | timing | shot lengths |

## Promotion (task close)
- Confirmed area lessons go into the style skill (`estilo-<area>/references/style.md`, `stock.md`, `higgsfield.md`, `color.md`); area-agnostic ones go into the labor skill they belong to (`reel-cut`, `envato-stock`, `reel-captions`, `premiere-assembly/references/motion.md`, `reel-core/references/mcp-gotchas.md`) and memory. Mark them `promoted` in `learned.md`.
- Keep `SKILL.md` ≤ 700 tokens (skill-creator / skill-improver rules); details live in references.
- Tell the user in one line what changed in the skill.

## Automatic trigger after an export
`scripts/export_watch.py` runs as a `UserPromptSubmit` hook (`~/.claude/settings.json`). It lists `renderDir` for `.mp4/.mov` newer than `lastExportSeen` (settled > 15 s) and injects "new export detected → run Sync and learn". It never touches Premiere.

## New areas
When the work belongs to an area with no `estilo-<area>` skill (barbershop, restaurant, real estate, podcast, product…):
- Work with `estilo-generico` and record lessons in a draft `<root>/.heaven-edit/estilo-<area>-draft.md`.
- At the end of the work, create `~/.claude/skills/estilo-<area>/` by copying `estilo-generico` and filling it with what was decided and learned (stock searches, Higgsfield prompts, motions, pacing, music, color, captions) plus its own `learned.md`. Follow skill-creator conventions, register it with skill-registry and tell the user.
