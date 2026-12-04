# Assembly mechanics (area-neutral)

Style values (ranges, levels, pacing) come from the active `estilo-<area>`; this file is HOW.

## Sequence and tracks
- Work on `<seq> v2` (`duplicate_sequence`), never the original. Verify the layout first; the user edits in parallel.
- Default roles: V1 A-roll + end-card background · V2 B-roll, intro graphic, logo · V3 overlays/transitions · V4 CTA · V5 captions · A1 voice · A2 music · A3/A4 SFX. Add tracks with `add_track` when needed.

## B-roll
- Strip audio first; place with `linkAudio:false`; check `unlinkedAudioRemoved:0`.
- Enter on the keyword the shot illustrates (learned); trim with `trim_clip {duration}` to land exactly on cuts.
- Scale: 4K vertical → 50, HD vertical → 100, horizontal → reframe/pan (motion.md).

## Overlays / transitions
- Straddle the cut: start 2–3 frames before, end 6–9 after. Light overlays: pre-render as ProRes 4444 with alpha = luma and keep Normal blend at 45-60 % opacity (numeric blend codes are unreliable, see reel-core gotchas).
- Assets: `<RESOURCES_ROOT>\Overlays` (film burns, Reel/Flash/Glitch transitions, light leaks).

## SFX
- One SFX on each visible event (overlay, B-roll entry, keyword, logo). Whoosh on overlays, pop/ding on keywords, riser into the end card, boom on the logo.
- Trim long SFX (`trim_clip`) so they don't overlap the next event. Library: `<RESOURCES_ROOT>\SFX\<category>`.

## Music
- One track on A2. Level is linear gain: dB = 20·log10(v) + 15 (0.1778 = 0 dB, 0.0998 ≈ −5, 0.0305 ≈ −15).
- Cut the song into body / bridge / outro so the outro lands on the end card; fade the last 0.5 s.

## End card
- Background (V1) + logo pop (V2: scale ~230 → 55 → 50 in ~0.6 s) + light leak bridging in (V3) + CTA on V4 0.5–1 s after the logo + fade out (opacity keys on the last ~0.3 s of every end-card layer).

## Export and check
- `export_sequence` with the user's preset to a NEW file in `render/`; poll with ffprobe; spot-check frames.
- After your own export, update `lastExportSeen` (reel-core learning) so the hook only fires on the user's exports.
