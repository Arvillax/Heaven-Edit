# Dispatch — who does what, and the brief to send

## Parallel vs serial
- Parallel (background agents, `run_in_background` / Agent tool): `envato-scout`, `caption-maker`, `higgsfield-maker`, `cut-analyst`. They write only their own files (stocks folder, Remotion `out/`, scratch).
- Serial (director only): every Premiere MCP call, every user question, every paid generation approval.
- Chrome downloads: only one `envato-scout` at a time (Chrome blocks parallel downloads).
- When an agent returns: verify its files exist (ls/ffprobe) before placing; relay proposals to the user.

## Brief template (all agents)
```
Task: <one sentence>
Project root: <<CLIENTS_ROOT>\<client>>   Sequence: <name> (<id>)
Style: estilo-<area> → read <paths to the relevant style files>
Inputs: <script lines with sequence times / transcript path / clip list>
Rules: no Premiere writes; no paid actions; storage per reel-core assets.md; artifacts in English.
Return: <exact output contract below>
```

## envato-scout
- Inputs: lines that need stock with times and the visual idea; style `stock.md`; max candidates per line (3–5).
- Phase 1 return: sheet path, table `# · slug · line · reason`, lines with no good result (→ Higgsfield).
- Phase 2 (after user picks): download picks, place in `material/stocks`, strip audio; return paths + resolution/fps/audio.

## caption-maker
- Inputs: final cut sequence id + times, transcript path (or cut audio to re-transcribe), Remotion project path, style caption section, CTA text from the script, corrections already known.
- Return: render paths (new names), duration, page list, any word it could not resolve.

## higgsfield-maker
- Inputs: lines lacking good stock, style `higgsfield.md`, budget.
- Return: proposals `# · line · prompt · model · credits` and NOTHING generated. Phase 2 only with the user's explicit OK quoted in the brief.
- Replacing an existing shot: pass a frame from the latest GRADED draft as the reference. Phase 2a: 3 preview stills (about 1.75 credits each), the user picks. Phase 2b: video, using start and end frames from the picked stills, `--sound off`, within the user's credit budget (director-lessons §7).

## cut-analyst
- Inputs: raw sequence clip list (names, ids, media paths, in/out), script text, language, scratch dir.
- Return: cut list table, uncovered lines, presenter name from the transcript, refined ranges ready for placement.

## Placement after agents (director)
- Stock/AI → V2 with `premiere-assembly`; captions → V5, CTA → V4; then overlays/SFX on the new events; snapshot.
- Event recaps (one flattened edit): AI shots go on V1 in place of the shot they replace. Keep them OUT of the color adjustment layer when they came from a graded reference (director-lessons §2).
