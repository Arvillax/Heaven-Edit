# Audio — reference ranges, not rules

## Voice
- Cleaned OUTSIDE Premiere with Adobe Podcast (Enhance Speech). Cleaned files often carry `-esv2-` in the name.
- In Premiere: level ~0 dB, no audio effects. Never add EQ, compression or denoise to the voice.
- Edit only by cutting: trim long pauses (> ~0.5 s) and head/tail silence.
- Never overwrite the voice track when placing other media (see mcp-gotchas.md).

## Music (one track per video)
- User-confirmed (learned.md): 0 dB in the hook, ~−5 dB under the voice, song outro on the end card (body / bridge / outro pieces).
- Observed: full level for the intro (~0 dB), duck ~-15 dB as the voice starts, settle ~-20 dB under the voice.
- Raise it back when the voice ends (end card), then fade out with the picture.
- Premiere stores Level as linear gain: panel dB = 20*log10(value) + 15 (0.1778 = 0 dB, 0.0305 ≈ -15.3 dB, 0.0183 ≈ -19.8 dB).
- Packs seen: hip hop promo, glamour, upbeat retro funk, luxury party.

## SFX
- Dense: ~1–1.5 SFX per second in the hook and B-roll stretches, at ~0 dB.
- A constant "typing" texture (`Typing 1.wav`) plus one accent family per video (clic + numbered mp3 hits, or "hero gold" + "Glitch").
- Accent hits are layered on the same frame as a click.
- Whooshes ("Swoosh Transition", Premiere Composer audio) belong on intro graphics and overlay transitions.
- Principle: SFX should land on something visible (cut, overlay, caption keyword, emoji pop). Flag SFX that land on nothing.
