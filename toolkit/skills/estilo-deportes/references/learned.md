# Learned — sports recaps (from a sports-event client, 2026)

## Decisions (2026-11-25)
- Format: horizontal 1920x1080, 23.976 (source 4K -> scale 50). No captions.
- Music: Envato, energetic rock + phonk; cuts land on the beat.
- Do not trust Premiere AI rough cuts: re-analyse all raw clips (motion energy + quality flags).
- Speed ramps are a core element: slow-mo only from 59.94 sources; 23.976 only speed-ups.
- All overlays / SFX / LUTs from <RESOURCES_ROOT>.
- Higgsfield only when the user names the shot.
- Footage is Sony A7 IV S-Log3 / S-Gamut3. Approved look: GHAlex V4 "GHAlex Tungsten - Eddy Bardales Bonilla.cube" (V-Log conversion) applied directly as Lumetri Input LUT; clean, warm, brand colors intact. Film LUTs (Bad Boys/Extraction) push teal even through a correct S-Log3->LogC chain, so avoid them for bright daytime events.
- Tool built: SLog3_SGamut3_to_LogC3_AWG.cube (65^3, EI800), in <client>/.heaven-edit/tools; useful to feed LogC-only LUTs.
- ffmpeg drawtext crashes on this machine (no fontconfig): label previews in the reply instead.
- Music: "Action Sport Driving Rock" (Alec_Koff, Envato, 140 BPM, 2:51, WAV). User rejected Race Drift Phonk and Clash; wanted more rock. Picked from analysed previews (strong guitar brightness + mid-track drop).
- Envato Content ID: track is NOT Claim Clear ready -> warn before YouTube.
- Music edit: splice only on downbeats at 16-bar phrase boundaries, 12 ms pre-roll + 15 ms crossfade; re-run beatmap on the edit to confirm a continuous grid (resid < 10 ms).
- Beat tool: premiere-assembly/scripts/beatmap.py (ffmpeg+numpy, integer-BPM lock); validated 10 ms max error over 150 s.
- MCP (Premiere 27.0): `import_folder` fails ("targetBin.importFiles is not a function"); firing several `import_media` calls at once hung the ExtendScript thread (bridge timeout). Import ONE file per call, sequentially, and verify between calls.
- speed_ramp.py: slices shorter than one source frame produced empty .mov files with exit 0 -> script now clamps slice to >= 2 source frames and fails on empty output; added --prores (10-bit) for log footage.
- Imported so far: music edit (000f43b7), C6230 (000f43b8). Pending: 9 ramps (material/ramps), C6251 C6258 C6324 C6348 C6355.
- Placement: use `add_to_timeline_batch` (102 shots in one pass). Durations come out as out-in (NOT exclusive) in the batch; the extra frame is overwritten by the next clip when placed in order. When re-placing a single clip AFTER its neighbours, pass out = in + slot exactly or it eats the next clip's first frame.
- Some project items (C6276, C6277, C6342) place AUDIO ONLY (0.5 s) even whole: stale marks/usage from the Premiere-AI rough cut. Swap them for equivalent shots instead of fighting it.
- Importing certain HEVC clips (C6251) opened a modal popup in Premiere (window title "OS_PopupWindow") that blocks the bridge; check the window title with Get-Process when the bridge stops answering.
- `export_frame` needs `set_active_sequence` first, otherwise "Illegal Parameter type".
- 4K S-Log3 in 1080p sequence: scale 50 on every shot (user reminder: "recuerda escalar las tomas del 100% al 50%").
- Blend modes via `set_effect_property "Modo de fusión"` are NOT reliable on Premiere 27 (value 22 behaved like Add/Linear Dodge, 20 like Normal). Robust route for light leaks/film burns: pre-render them as ProRes 4444 with alpha = luma (ffmpeg alphamerge + curves '0/0 0.15/0 1/1') and composite in Normal at 45-60 % opacity.
- `add_track position:"below"` inserts at index 0 (top) and shifts existing audio tracks down: re-read track indexes after adding.
- `add_adjustment_layer` only places an existing project adjustment layer: the user must create it once (File > New > Adjustment Layer).
- Opacity fades exported with `export_frame` show as alpha in the PNG, not darkening: check the alpha channel.
- SFX mix that worked: whooshes 0 dB peaked on ramp cuts, impacts -3 dB, booms -6 dB, risers -8 dB with the peak on the drop; music 0 dB.
- Shake recipe: scale 53 (margin +/-57 px x, +/-32 px y at 1080p), Position keys every 2 f: [.508,.494],[.493,.506],[.505,.496],[.497,.502],[.5,.5].
- Export: no horizontal user preset; system "4E49434B_48323634/00 - Match Source - High bitrate.epr" (H.264) works through presetPath.
- Final mix (draft2): music -7 dB, whooshes -7, hits -10, booms -13, risers -15 -> -13.2 LUFS, true peak -3.6 dBFS. At music 0 dB the Envato master gave -6.1 LUFS and +1.9 dBFS true peak (clipping): always measure the draft with ffmpeg ebur128.

## From the user's own edit of Recap v1 (2026-11-26) — confirmed preferences
- STORY ORDER (user): race -> people climbing the hill -> medals being hung -> runners receiving/showing medals and waving -> sponsor stands -> awards -> the medal at the end. Sponsor booths never in the intro; medal-showing never inside the awards.
- Pacing: keep fast beat cuts for the race, but hold people/medal/booth shots longer (0.8-2.3 s); the user layered those holds on V2/V3 above the beat cut.
- User ramp style (read from Time Remapping in the .prproj): mid-shot SPEED BURST — 1x for ~0.25-0.7 s, Bezier ease up to 13-22x for ~0.25-0.4 s (eats 3-4.5 s of source), ease back to 1x. Also a light constant ~1.35x on people/booth shots, and a 1x -> 5x -> 1.5x ease-out on a booth shot. Ramps go on celebration/booth shots, not only on cuts.
- User left a deliberate music stop (2 beats of silence) inside the awards: keep the user's music cuts; put a still/detail shot (trophies) there.
- Green sequence markers = "change this shot" or "fill this gap"; purple named markers = story section boundaries.
- Hill footage = C6326/C6252 (Castrol arch, dirt path uphill) and C6300/C6301 crowd walking the field; medal hanging = C6273-C6277 (staff in orange vest). Shot descriptions from the analyst missed "hill": look at contact sheets.
- User rule (2026-11-26): NO slow-motion ramps for now — only base speed (100 %) and fast (speed-ups, bursts, 1.35x). Podium 59.94 shots play at base speed.
- Premiere 27 was abandoned for this job (ghost clip bug); work continues in Premiere 26.5.3 on larach_P26.prproj (project version 45).

## From the user's trim pass on Recap v3 (2026-11-26)
- User cut 10 shots I had added (C6298 C6325 C6330 C6331 C6340 C6345 C6349 C6369 C6375 C6377) and the C6373/C6088 burst ramps: the awards section wants fewer, cleaner podium shots, not fill.
- User extended C6329 (hug), C6337 (trophies up) and C6379 (medal showing): emotional moments get 1.5-3.5 s holds.
- User moved C6310 (trophies) right after C6379; of 3 closing medal shots keep only the last (C6271) and move one (C6269) in front of the medal-waving shot (C6318). C6267 dropped.
- Final delivery layout: ALL shots flattened on V1, no gaps ("solo corre los videos en su lugar"): close gaps by sliding clips, never add or change clips. Burns on V4.
- When the video shrinks but the music stays: music-locked SFX (hits/booms/risers on drops) keep their time; whooshes follow their clip. Cut the music at the video end with a ~1.5 s level fade.
- Overlays (film burns) are 1920x1080: scale 100, not 50. Check resolution before a blanket scale pass.

## Overlay pass on Recap v4 (2026-11-26) — user asked for "more overlays and transitions, nothing basic"
- Layers that worked: dust & scratches texture over the whole recap (V3, luma-alpha, 55 %); orange "4k Rough Texture" transitions on section changes (80 %) with their own SFX (-10 dB); white "Glitch Transition" flashes on fast cuts (70 %) with "glitch swoosh" SFX (-12 dB, peak 0.28 s, starts 0.28 s before the cut); impact zoom 62 -> 53 -> 50 in 5 frames on section-start shots.
- Center each transition on its peak-coverage frame (signalstats YAVG max), trimmed to the active window (Y > 25).
- Overlays sit ABOVE the color adjustment layer (V2), so the LUT does not tint them.
- Flash/Reel transitions in Recursos are vertical (1080x1920): not for horizontal jobs.
- MCP: `import_folder` still fails on 26.5 ("targetBin.importFiles"). `import_media` of big ProRes 4444 files often returns "bridge not running", but the item still imports: wait ~30 s, verify, then confirm with `find_project_item_by_name` before retrying.
- Color: the user loads the Input LUT by hand (Lumetri > Input LUT > Browse); check it by comparing frame luma and saturation stats before and after.

## User trim pass on Recap v4 (2026-11-27)
- The user trimmed 8 shots (C6269, C6335, C6341, C6329, C6376, C6360, C6374, C6271) and removed C6270: the recap went from 64.7 to 55.6 s. Tighter is better; long holds get shortened after the first watch.
- The user extended the music over the deliberate pause (no more music stop) and slipped that piece's in-point by 1 frame.
- Rule confirmed again: after a user trim, only slide the clips to close the gaps (no fill, no clip edits), then move overlays, transitions and whooshes with their cut, and re-cut the music, the end fade and the end-of-sequence layers.

## Higgsfield finale shot (2026-11-27)
- Medal finale: 3 preview stills with gpt_image_2_6 (medium, 2k, 1.75 cr each, real medal frame as reference), then Kling 3.0 pro, 3 s, sound off, start image = medal forming from light, end image = beam sweep: 4.5 credits. Output is 1912x1080 at 24 fps, so scale it to ~100.5 in a 1080p sequence.
