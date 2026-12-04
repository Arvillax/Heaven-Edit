---
name: reel-cut
description: "Trigger: cortar contra guion, quitar errores y silencios, transcribir tomas, lista de cortes. Script-based rough cut of raw takes for Heaven Edit."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Turn raw takes + a script into an approved cut list (and, for the director only, a `<seq> - corte guion` sequence). Usable by the `cut-analyst` agent (no Premiere writes) or by the director.

## Hard Rules
- Needs the script: if missing, stop and ask.
- Transcribe in the content's language; the presenter's name comes from the transcript.
- Snap every edge to audio energy (`scripts/refine_edges.py`), never to raw Whisper times.
- Prefer one clean continuous take over stitching lines from different takes.
- Show the cut list before any Premiere write; only the director builds the sequence (empty duplicate, see `reel-core`).

## Execution Steps
1. Inventory clips (`list_sequence_tracks` on the raw sequence) → `clips.json`.
2. `scripts/transcribe.py` per clip (GPU falls back to CPU), `scripts/silences.py`.
3. `scripts/match_script.py` → cut list; fix uncovered lines by hand (`references/take-selection.md`).
4. `scripts/refine_edges.py` on every range; check head/tail energy of each join.
5. Return the cut list table (line, take, range, heard text, notes).

## Output Contract
- Cut list: line → clip, source range, heard text, differences vs script, total duration.

## References
- references/cut-workflow.md — full procedure and placement on the empty duplicate
- references/take-selection.md — choosing takes, restarts, uncovered lines
- scripts/transcribe.py, silences.py, match_script.py, refine_edges.py
