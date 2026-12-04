---
name: estilo-eventos
description: "Trigger: recap de evento, cumpleaños, quinceañera, fiesta, boda, equipo audiovisual, pantallas, luces. Editing style for social-event recaps used by heaven-edit."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Style profile for social-event recaps (birthdays, quinceañeras, parties), including recaps that sell the AV/entertainment gear (LED screens, moving heads, LED floors, consoles). The director `heaven-edit` loads it; mechanics live in `premiere-assembly`.

## Hard Rules
- Confirmed lessons in `references/learned.md` win over `references/style.md`.
- Vertical 1080x1920; 4K vertical footage at Motion scale 50, no reframing.
- Chronology: empty venue + gear first, then the venue with people. Respect the user's max length.
- Every cut on the music beat grid (`beatmap.py`). Music, LUTs and paid AI: propose and ask first.
- Color = one adjustment layer with two Lumetri (log→Rec709, then creative); the user loads the .cube files by hand.
- Overlays, SFX and LUTs come from `<RESOURCES_ROOT>`; client end cards and graphics (V4+/user tracks) are never edited, only moved with their cut.

## Execution Steps
1. Read `style.md`, `color.md`, `learned.md`; probe footage (rotation, fps, camera XML for log type).
2. Contact sheet → classify empty-venue / gear / people / unusable → chronological shot list → approval.
3. Music pick (Envato sheet) → beat map → act grid → build → overlays/SFX → color → export and verify.
4. After each user revision, log lessons in `learned.md`; promote confirmed ones into `style.md` / `color.md`.

## Output Contract
- None of its own; it shapes the director's plan and agent briefs.

## References
- references/style.md — format, structure, pacing, music, overlays, SFX, motion, end card
- references/color.md — S-Log3 grading setup and looks that worked
- references/learned.md — lessons ledger (first job: event-client birthday recap, Nov 2026)
