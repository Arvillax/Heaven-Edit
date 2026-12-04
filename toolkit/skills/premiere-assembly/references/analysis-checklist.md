# Analysis checklist (read-only)

Inventory with `list_sequence_tracks`, `list_clip_effects` (summarized), `get_keyframes`, `get_clip_properties`, `list_markers`. Delegate wide inventories to a read-only subagent to keep context small.

## Inventory
- [ ] Format: resolution, fps, duration; track roles actually used.
- [ ] Business name (transcript) and brand colors (logo).
- [ ] Hook (first ~6 s): cuts, zooms, graphics, SFX density, what happens on each word beat.
- [ ] A-roll: zoom keyframes (direction, span, linear?), punch-ins, longest static stretch.
- [ ] B-roll: count, durations, speed, grade, relevance to the voice.
- [ ] Overlays: type, duration, blend, opacity, position relative to cuts.
- [ ] Captions: source (editable or burned), readability, overlap with face.
- [ ] Emojis / graphics: present? fitting?
- [ ] End card: logo animation, CTA present and matching the script's CTA, final fade.
- [ ] Music: level curve, ducking under voice, ending (swell, fade).
- [ ] SFX: count, families, how many land on a visible event.
- [ ] Color: A-roll grade, B-roll match.

## Gaps seen before (check them first)
- B-roll without grade next to graded A-roll.
- Music without fade-out at the end.
- Most SFX not aligned with cuts/overlays; overlays without whoosh.
- Linear zooms (no ease) and static hook.
- Burned-in captions that cannot be corrected.
- No CTA on the end card.

## Output
A ranked proposal list: what, where (approx. time), why (principle), cost (time/credits), risk. Mark situational items (emojis, new stock, AI generation) as "ask first".
