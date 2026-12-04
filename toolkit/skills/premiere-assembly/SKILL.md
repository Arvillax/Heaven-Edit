---
name: premiere-assembly
description: "Trigger: armar la edición en Premiere, B-roll, overlays, SFX, música, cierre, movimientos (zoom, paneo, temblor, rampa de velocidad). Premiere assembly and motion library for Heaven Edit."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Everything that writes to the Premiere timeline after the cut: B-roll, overlays, SFX, music, end card, A-roll motion, speed effects, draft export. Only the director (main conversation) uses it — one Premiere writer at a time.

## Hard Rules
- Load `reel-core` first (gotchas, storage, snapshots). Read back after every write.
- Values come from the active `estilo-<area>`; this skill gives the mechanics.
- Never overwrite the voice; strip audio from B-roll; no voice effects.
- Motions must never expose frame edges (`references/motion.md` math).
- Emojis and paid AI clips only after the user approved them (the director asks).

## Execution Steps
1. Duplicate to `<seq> v2`; read tracks and markers.
2. A-roll motion per the style (`references/motion.md`).
3. Place B-roll/AI clips from `envato-scout` / `higgsfield-maker`; overlays + SFX on the events (`references/assembly.md`).
4. Music with levels and structure from the style; end card.
5. Place captions/CTA renders from `caption-maker`.
6. Export a draft, check frames, snapshot (reel-core).

## Output Contract
- Changes by time, what was verified (read-backs, frames), draft path, manual leftovers (Lumetri paste, voice swap, listening).

## References
- references/assembly.md — tracks, B-roll, overlays, SFX, music, end card, export
- references/motion.md — zooms, pans, shake, whip, speed ramps, freeze, reverse
- references/analysis-checklist.md — reviewing an existing edit
- scripts/speed_ramp.py — ffmpeg speed ramps (`--prores` for log footage)
- scripts/beatmap.py — beat/bar/section map of a song (ffmpeg + numpy, integer-BPM lock)
