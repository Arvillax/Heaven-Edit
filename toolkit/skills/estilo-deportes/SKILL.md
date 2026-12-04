---
name: estilo-deportes
description: "Trigger: recap deportivo, carrera, maratón, evento deportivo, torneo, premiación. Editing style for sports-event recaps: beat-cut pacing, speed ramps, music, SFX, overlays and color, used by heaven-edit."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Style profile for sports-event recaps (races, tournaments, award ceremonies). The director `heaven-edit` loads it and passes the relevant parts to each labor; it holds no mechanics (those live in `premiere-assembly`).

## Hard Rules
- Confirmed lessons in `references/learned.md` win over ranges in `references/style.md`.
- Never trust a Premiere-AI rough cut: re-analyse every raw clip (motion energy + quality flags) before cutting.
- Every cut lands on the music beat grid (`beatmap.py`); slow-mo only from 50/60 fps sources, 23.976 sources only speed up.
- Music, LUT and Higgsfield shots: propose, let the user listen / see, ask first. No captions unless asked.
- Overlays, SFX and LUTs come from `<RESOURCES_ROOT>`.

## Execution Steps
1. Director reads `style.md` + `learned.md` before planning; check content type from footage (the "event" may not be what the name suggests).
2. Music → beat map → music edit on 16-bar phrases → slot grid → shot assignment → storyboard for approval.
3. Ramps, assembly, SFX, overlays, motion per `style.md`; color per `color.md`.
4. After a sync, new lessons go to `learned.md`; confirmed ones get promoted into `style.md` / `color.md`.

## Output Contract
- None of its own; it shapes the director's plan and the agents' briefs.

## References
- references/style.md — format, pacing per section, ramps, SFX, overlays, motion, end
- references/color.md — S-Log3 looks that worked
- references/learned.md — lessons ledger (first job: a sports-event recap, 2026)
