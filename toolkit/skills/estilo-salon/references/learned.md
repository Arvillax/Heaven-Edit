# Learned lessons ledger

Status: candidate (seen once) → confirmed (seen ≥ 2 or user-confirmed) → promoted (copied into a reference).
Format: `- [type] rule — evidence (date · client · sequence) · count · status`

## Cut
- [cut] Cut edges on audio energy, not Whisper times: start in the dip before the onset (~0.05–0.15 s lead), end after the decay of the last word — user reported abrupt cuts with Whisper edges; fixed with refine_edges.py (2026-11-24 · the salon client · Secuencia 06) · 1 · confirmed (user)
- [cut] The user re-trims cut edges by hand after the rough cut; expect it and re-read the cut before building v2 (2026-11-25 · the salon client · Secuencia 06 - corte guion: C0339 slipped 1 f, C0340 in moved) · 1 · candidate
- [cut] Prefer one continuous take over stitching lines from different takes when the take is clean — user replaced C0342 ("Y lo mejor… dura") with the continuous C0345 run (2026-11-25 · the salon client · Secuencia 06) · 1 · candidate

## Framing / zoom
- [framing] Slower zooms, fewer jump zooms: a pull-out spans the whole visible A-roll stretch (≥ ~1.2 s); no jump zoom mid-sentence (user moved the C0340 jump from 0:07.4 to under the B-roll at 0:10.1 and stretched the C0345 67→62 ramp from 0.7 s to 1.3 s) (2026-11-25 · the salon client · Secuencia 06 v2, export "Secuencia 06 v2.mp4", diff-20261125.json) · 1 · candidate
- [framing] A-roll zoom pattern: alternate pull-outs from 66–73 % (Y offset +90…+190 px to keep the face framed, never exposing edges: offset ≤ (3840·s/100 − 1920)/2) to 55–59 % with slow push-ins 50 → 55–57 %; jump zooms on phrase changes inside long takes; B-roll static — copied from Secuencia 05 v2 on request (2026-11-25 · the salon client) · 1 · confirmed (user asked to copy it)

## Timing
- [timing] B-roll enters ON its keyword, not before it (it may run ~0.3–0.4 s into the next line); overlays move with the B-roll entry — user moved "hands" 1.29→2.09 s (on "manos") and hot-pink 21.69→22.23 s (2026-11-25 · the salon client · Secuencia 06 v2, export "Secuencia 06 v2.mp4", diff-20261125.json) · 1 · candidate

## Stock
- [stock] Nail B-roll: striking/extravagant nails, but no busy or costume background; crop tight on the hand (scale ~140 on 4K) when the background distracts (2026-11-25 · the salon client · Secuencia 06 v2, 0:19 marker) · 1 · confirmed (user)
- [stock] "3D nails" = nails with relief decoration (flowers, charms, crystals); Envato has few — check Higgsfield if needed (2026-11-25) · 1 · candidate

## Audio
- [audio] Music: 0 dB during the hook, ~−5 dB under the voice (not −20), outro of the song on the end card; music cut in 3 pieces (body, bridge, outro) — user edit of Secuencia 05 v2 (2026-11-24 · the salon client) · 1 · confirmed (user edit)

## Color
- See `color-learned.md`. The user pastes Lumetri by hand (Ctrl+Alt+V, Lumetri only, uncheck Motion).

## Audio (process)
- [audio] The user replaces the A1 camera audio with one Adobe Podcast file (`<name>-esv2-…wav`) spanning the whole cut; never rely on A1 clip boundaries after the cut (2026-11-25 · the salon client · Secuencia 06 v2, export "Secuencia 06 v2.mp4", diff-20261125.json) · 2 (05 v2 + 06 v2) · confirmed
- [audio] Riser: start `Riser 1.wav` ~0.9 s into the file (user trimmed the slow start) (2026-11-25 · the salon client · Secuencia 06 v2, export "Secuencia 06 v2.mp4", diff-20261125.json) · 1 · candidate

## Captions
- [captions] Keep the words as spoken; `corrections` only fix spelling/punctuation, never rewrite to the script ("acrílicas" → back to "acrílico") (2026-11-25 · the salon client · Secuencia 06 v2) · 1 · confirmed (user)

## Graphics
- [graphics] Glitch transition (`<RESOURCES_ROOT>\Overlays\Glitch Transition\Glitch Transition (10) @adobe basics.mp4`, src 0.13–0.50 s, rotation −90, scale 50) straddling the jump zoom on the closing line "Te espero en…" (2026-11-25 · the salon client · Secuencia 06 v2, export "Secuencia 06 v2.mp4", diff-20261125.json) · 1 · candidate
- [graphics] Intro "Gráfico" (squash pop + flash, 0–0.375 s on V2/V3) is added by the user by hand; leave room for it, don't place B-roll before 0.4 s (2026-11-25 · the salon client · Secuencia 06 v2) · 1 · candidate

## Process
- [process] User leaves Premiere markers as instructions (e.g. "change this stock") — read them first (2026-11-25) · 1 · confirmed
