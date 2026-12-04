# Event recap style

## Format
- 1080x1920 @ 23.976. Sony 4K vertical footage arrives as 3840x2160 + rotation 90 → Motion scale 50.
- Some clips carry rotation 180 (upside down): check before use.
- Length: user cap (first job: ≤50 s; final 44.8 s incl. client end card).

## Structure
| Act | Content | Pacing |
|---|---|---|
| 1 Build | Empty venue wide → gear details (LED wall, moving heads, LED floor, console, pads, laptop, brand logo) | 2-beat shots (≈1 s), riser into the drop |
| Drop | Impact hit + glitch overlay | — |
| 2 Party | Entrance, performers on the LED floor, first dances, crew at the console, dance floor | 1–2 beats; 4 beats for hero shots |
| End | Wide/group shot → client end card (the client brand) | Music outro under the card |
- Skip speeches/toasts: no gear, they kill the pace.
- Within each act keep camera file order (= chronology).

## Music
- Rock + funk, ~110–125 BPM, build + drop near 15–20 s (first job: Envato "Coming In Hot", PremiumBeat, 115 BPM, 62 s edit).
- Edit on bar boundaries: body + original outro so the song ends naturally; target −14 LUFS, TP ≤ −1.

## Overlays / SFX
- Texture: dust & scratches full length, 40 %.
- Transitions: one overlay + whoosh every ~4–5 cuts (≈11 in 45 s), alternating glitch / rough texture / film burn, 65 %, peak frame on the cut.
- All overlays pre-rendered vertical luma-alpha ProRes 4444 (crop 9:16 → 1080x1920, 23.976).
- SFX: riser into drop (−8 dB; optional, the user removed it on the tree recap), big hit on drop (−5 dB), short dry whoosh per transition (−9 dB).

- Graphic transitions (user-confirmed, tree recap): Premiere Composer "Gráfico" transitions as a pair straddling the cut (~0.15–0.3 s each side) on V3–V5, on ~6 key cuts (opener, drop, section changes, into the end card), each with its own transition SFX on A4 (sped-up "Transition Complex", "Swoosh Transition", EQ'd swoosh). They are applied by the user in Premiere; the director leaves those tracks and only moves them with their cut.
- Full-length texture is optional: the user removed it once graphic transitions were in.
- Handheld gear close-ups / sparklers: Warp Stabilizer before delivery.

## Motion
- Every shot: procedural push-in, Scale 50 at clip start → 55 at clip end (two keys in source time).
- Skip shots with speed ramps (ask which; ramps are not readable from ExtendScript).

## End card
- Client provides it (the client brand transition with its own audio + graphics). Fade the music over the first ~1.7 s of the card.
