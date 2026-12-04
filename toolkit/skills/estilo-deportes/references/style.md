# Sports-event recap style

## Format
- Default horizontal 1920x1080 at the footage fps (23.976). 4K sources at scale 50. No captions unless asked. Length 60-90 s cut from the song structure.

## Music
- Energetic rock/phonk with a clear build, break and drop; 125-160 BPM. Prefer tracks with dynamic contrast (a real break) over flat-loud ones: slow-mo needs a breath.
- Edit the song on 16-bar phrase boundaries (downbeat - 12 ms, 15 ms crossfade) to: intro -> drop 1 (16 bars) -> break -> drop 2 (16 bars) -> outro. Re-run beatmap on the edit: grid residual < 10 ms.

## Story (user-confirmed order)
arrival/start -> race -> hill -> medals being hung -> receiving/showing/waving -> sponsor stands -> awards (slow-mo opener) -> medal finale. Map it onto the music: race on drop 1, people/stands in the second half of drop 1, awards on the break + drop 2.

## Pacing (slots on the beat grid, frame-snapped)
| Section | Shot length | Content |
|---|---|---|
| Opener | pickup to bar 1 | welcome sign / event title |
| Intro | 1 bar, then 2 beats | wides, arrival, mascots, crowd; slow push-in 50->55 |
| Drop 1 | 4-bar cycle 2,2 / 1,1,2 / 2,2 / 1,1,1,1 beats | the race: start, runners, finish line, medals |
| Break | 2 x 2 bars | 59.94 slow-mo ramps 250->40->250 % on the key moment |
| Drop 2 | same cycle | awards / podium / celebrations |
| Outro | 1 bar x2 + hero | medal details, hero shot push-in 50->57 + fade |
- Never the same clip in adjacent slots; one window per clip when the pool allows.

## Ramps
- User style: mid-shot speed bursts (1x -> ease -> 13-20x ~0.3 s -> ease -> 1x) on 3-5 celebration/booth shots, plus 1.35x constant on some people shots (see learned.md).
- Speed-up transitions on the last slot of each 4-bar phrase (100 -> 400 % into the cut). Slow-mo hits only on 50/60 fps sources. Render with speed_ramp.py `--prores` for log footage.

## SFX (one per visible event)
- Whoosh peak on every ramp cut (-7 dB), riser peak on each drop (-15 dB), big hit on each drop (-10 dB), boom on each slow-mo hold (-13 dB), long whoosh into the outro. Music -7 dB (loud Envato masters). Target -14 LUFS, true peak below -1 dBFS.

## Overlays
- Film burns on section changes (drop 1, break, drop 2, outro), straddling the cut, as luma-alpha ProRes 4444 at 45-60 % opacity (Normal).
- Confirmed "not basic" stack (a sports-event client): dust & scratches over the whole recap (55 %), orange Rough Texture transitions on section changes (80 %, own SFX -10 dB), white Glitch flashes on fast cuts (70 %, glitch swoosh -12 dB), impact zoom on section-start shots. Peak frame on the cut.

## Delivery shape (user-confirmed twice)
- Final edit flattened on V1, no gaps; the user trims after each draft, and the recap tightens (64.7 -> 56.3 s). Prefer fewer, cleaner podium shots over fill.
- Hero finale can be an AI shot (Higgsfield/Kling) built from the graded medal frame: it assembles from light and a beam sweeps it, then fade to black.

## Motion
- Shake on the first hit of each drop phrase (scale 53, 5 Position keys over 8 f). Push-ins on intro/outro. No motion on 10-frame slots.
