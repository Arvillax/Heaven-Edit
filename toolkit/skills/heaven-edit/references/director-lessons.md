# Director lessons (area-neutral)

Learned on a sports-event recap job (Nov 2026). Area-specific values live in `estilo-<area>/references/learned.md`; this file is HOW the director runs any job.

## 1. The draft loop with the user
- The user edits by hand between drafts (trims, removals, music tweaks, ramps). On every new request, READ THE SEQUENCE FIRST (structure check below), diff it against the last known state, and treat the user's changes as lessons before writing anything.
- The user may be editing at the same time. Run the structure check after every write batch; if clips, tracks or gaps appear that you did not create, STOP and ask before touching them. Never "fix" the user's in-progress work.
- Short instructions are literal: "solo córrelos" = slide clips to close gaps; no fill, no new clips, no in/out changes. "Corrige los overlays y efectos" = move them with their cut, nothing else.
- Each export gets a new name (`draftN`). If a draft is wrong, say so and export the next number; never overwrite.

## 2. Track layout that survived every revision
| Track | Content |
|---|---|
| V1 | every shot, flattened, no gaps (AI shots included) |
| V2 | color adjustment layer (Lumetri Input LUT) |
| V3 | full-length texture (dust/scratches, luma-alpha) |
| V4 | transitions, flashes and burns (never overlapping) |
| V5+ | user graphics: do not touch |
| A1 | whooshes and transition swooshes (follow the cut) |
| A2 | hits and booms (locked to the music) |
| A3 | music |
| A4 | risers and transition SFX |
- Overlays go ABOVE the color layer so the LUT does not tint them.
- AI shots generated from an already graded frame must NOT sit under the color layer (double grade): end the layer where they start.

## 3. Closing gaps after a user trim (protocol)
1. Build the gap list from V1 (start, frames). Shift = sum of the gaps that end before the anchor.
2. Slide V1 clips and every overlay or SFX that belongs to a cut (anchor = the cut it straddles) by that shift, in ascending target order.
3. Keep music-locked SFX (hits, booms, risers on drops) and the music itself at their time.
4. Re-cut the tail: last music piece (new out + ~1.5 s level fade, removing the old fade keys), color layer, texture tiles and long whooshes, all to the new end.
5. Keyframes are in source time and move with their clip. A fade or push-in whose keys fall after the clip's new out-point is dead: add new ones.
6. Run the structure check, save, export, verify.

## 4. Bulk timeline edits: ExtendScript, not 80 MCP calls
- `execute_extendscript` only returns a value from `(function(){ ... return x; })()`.
- Move: find the item by `nodeId`, set `t = new Time(); t.ticks = String(targetFrame*10594584000 - Number(item.start.ticks)); item.move(t)`. That is a relative offset; 10594584000 ticks = 1 frame at 23.976. Verify `start.ticks` in the same script. In/out, effects and keyframes are kept.
- Parallel `move_clip` calls can land out of order and overwrite neighbours. Sequential MCP calls are safe but slow.
- Structure check (run after every batch). For every track, report: clip count, end, overlaps, and V1 gaps.
```js
(function(){var s=app.project.activeSequence,FT=10594584000,r=[],T=[['V',s.videoTracks],['A',s.audioTracks]];
for(var k=0;k<2;k++)for(var i=0;i<T[k][1].numTracks;i++){var c=T[k][1][i].clips,p=null,g=0,o=0,l=0,d=[];
for(var j=0;j<c.numItems;j++){var a=Number(c[j].start.ticks)/FT,b=Number(c[j].end.ticks)/FT;
if(p!==null){if(a<p-0.01){o++;d.push('OV '+c[j].name);}else if(k==0&&i==0&&a>p+0.01){g++;d.push('GAP@'+(p*FT/254016000000).toFixed(2));}}
p=Math.max(p===null?0:p,b);l=Math.max(l,b);}
r.push(T[k][0]+(i+1)+' n='+c.numItems+' end='+(l*FT/254016000000).toFixed(3)+' gaps='+g+' ov='+o+' '+d.join(';'));}return r.join(' | ');})()
```

## 5. Overlays that "don't look basic"
- Stack 3 layers plus motion: a continuous texture (V3), section-change transitions with their own SFX, short flashes on fast cuts with a swoosh, and an impact zoom (62 -> 53 -> 50 in 5 frames) on section-start shots.
- Prepare every overlay before importing:
  - Probe resolution and orientation (vertical packs are useless in 16:9).
  - Measure the peak-coverage frame (signalstats YAVG) and the active window.
  - Render luma-alpha ProRes 4444 at 1080p and the sequence fps, trimmed to that window.
  - Place it so the peak lands on the cut.
- Preview the composite before importing. To check that alpha works, extract an RGBA PNG first; an ffmpeg overlay with a seeked .mov silently showed nothing.

## 6. Color
- Look = one adjustment layer with Lumetri Input LUT. In a localized Premiere (Spanish) the MCP cannot write the LUT path. Apply "Color de Lumetri" with no parameters; the user picks the .cube (Input LUT > Browse). Never retry `apply_lut`: each retry stacks another Lumetri. If one got stacked, lift the layer and place a clean one.
- Verify the LUT objectively: export the same frame before and after and compare YAVG and SATAVG (here 137 -> 163, sat 5 -> 13). Do not trust the eye or the user's "done".

## 7. Higgsfield shots (the user names the shot)
- Reference = a frame from the latest GRADED draft, so the AI shot matches the look.
- Quote, then make 3 cheap preview stills (gpt_image_2_6, medium, 2k, about 1.75 credits each; the stills double as Kling frames). The user picks, then video. Kling 3.0 start + end frames gives "it assembles" moves. `--sound off` cut the cost from 6 to 4.5 credits for 3 s pro.
- Probe the output (here 1912x1080 at 24 fps -> scale 100.5) and report the credits spent and remaining.

## 8. Verification before saying "done"
- Export -> ffprobe duration -> full decode (`-f null`) -> ebur128 (target about -13 to -14 LUFS, true peak below -1) -> `blackdetect` around every edited cut -> contact sheet of the changed spots.
- Report what the user changed that you noticed, what you changed, and what is manual or pending.

## 9. Premiere and bridge
- Premiere 27 produced ghost clips (overlaps that are invisible and impossible to select): work in 26.5.3. Overlaps on one track are the trigger, so check for them.
- Heavy ProRes imports time out the bridge but still import. Wait about 30 s, `verify_premiere_connection`, `find_project_item_by_name`, then continue. `import_folder` is broken; import one file per call.
- Batch placement lands about 1 in 3 clips 1 frame short: read back and `trim_clip` to the planned end.
- A batch or bulk script can drop the bridge mid-call yet still finish: `verify_premiere_connection`, then read the timeline before redoing anything.

## 10. Learned on the event-client birthday recap (Nov 2026)
- Gap closing: a single-pass `item.move()` by precomputed offsets under-moved clips. Use a sequential pass: for each V1 clip in order, if `start > prevEnd` move by `prevEnd - start`, then read back.
- Speed ramps (time remapping) are invisible to ExtendScript (speed reads 1, no keys). Ask the user which shots have ramps before applying per-clip motion.
- Procedural push-in: per clip, Motion Scale keys at `inPoint` (50) and `outPoint − 1 frame` (55); verify 2 keys and values on every clip.
- Client end cards carry their own audio: check the peak around them (`astats` per 0.5 s) and fade the music under the card.
- Raise the loudness check to every export: music at default clip gain landed −9.5 LUFS.
- Footage probing: read rotation side data (90 = vertical, 180 = upside down) and the camera XML sidecar for the log curve before planning color.
- `ffmpeg drawtext` on Windows needs an explicit `fontfile='C\:/Windows/Fonts/arial.ttf'`; concat lists need Windows paths, not `/c/...`.
- Overlay prep: measure the peak (signalstats YAVG), cut a ~0.9 s window around it, crop 9:16, luma-alpha ProRes 4444; place `start = cut − peak_offset`.
- Close every job by writing what was learned into the skills (style `learned.md`/`style.md`, this file); the user asked for this explicitly.

## 11. Learned on the event client tree-lighting recap (Nov 2026)
- New 1080x1920 23.976 sequence without a template: ExtendScript `app.project.createNewSequenceFromClips(name,[4K vertical item],bin)` (gives 2160x3840 @ 23.976), then `set_sequence_settings {width:1080,height:1920}`; then remove the seed clip.
- Frame-exact V1 build in ONE ExtendScript call: per row `item.setInPoint(ticks,4)`, `setOutPoint(ticks,4)`, `track.overwriteClip(item, TimeObject)`, then `clearInPoint/clearOutPoint`. 41 clips landed exact (no 1-frame errors, unlike add_to_timeline_batch). Camera audio lands on A1: remove it in the same pass.
- Push-in in the same pass: Motion component by matchName `AE.ADBE Motion`, `properties[1]` = Scale; addKey at inPoint (50) and outPoint−1f (55); verify 2 keys per clip.
- `app.project.importFiles([paths],true,bin,false)` imported 10 .mov overlays in one call (only `import_folder` is broken).
- Extra tracks: `app.enableQE(); qe.project.getActiveSequence().addTracks(1,3,1,1,3,0,0,0,0)` adds one video + one audio track at the end.
- Export preset: the user's `Documents/Adobe/Adobe Media Encoder/26.0/Presets/Vertical HD.epr` works with `export_sequence presetPath`.
- Loudness check: astats `reset` counts audio frames and Peak_level is a running max — to locate a clip peak, compare the ebur128 TP with the hits' timeline positions instead.
- Animatic first: render the approved cut list with ffmpeg at 540x960 with music + end card and send it before any Premiere write.
- Second `apply_effect "Color de Lumetri"` on the same clip returns "could not be uniquely identified / retryUnsafe" but the effect IS added: check the component list (two `AE.ADBE Lumetri`) and do not retry.
- `isAdjustmentLayer()` is not available on project items here; find the layer by name ("Capa de ajuste").
- Gap closing in one ExtendScript pass with a monotone time map `nt(t)` (subtract the gaps that end before t; inside a gap, collapse to its start): apply it to V1 starts, overlay/whoosh midpoints, adjustment-layer starts and ends; then trim texture to the card and rebuild the music fade at the card. Linked card audio did not follow `move()` of the video: check and move it.
- Nested sequences parked after the end card extend `export_sequence` (entire) to their end: mention it or export in/out.
- Learning pass ("analiza y aprende de mis cambios"): one ExtendScript readback per clip with name, start/end, in-point, speed (`getSpeed()`), Motion scale keys, non-default opacity and the list of extra effect displayNames. Diffing that against the last snapshot surfaced every user change (swapped shots, speed 2.0, per-shot Lumetri, Warp Stabilizer, Composer graphics, SFX speed/EQ, internal music edits, card trim) in one call.

## 12. Learned on the newborn-welcome reel (Nov 2026)
- Dissolves: verify them in the EXPORT (blackdetect + frames at each cut). `add_transition_to_clip` landed at the clip END and one-sided (fade to black); `accepted_unverified` proves nothing. Working call: QE clip item `.addTransition(t, false, '12', '0', 0.5, false, true)` gives a centered, two-sided dissolve at the clip end (6-frame handles each side). `track.transitions[i].remove(false,false)` removes them.
- Blend mode (Premiere 26.5.3 Spanish): Opacity component `properties[1].setValue(22,true)` = Screen; Normal reads 18. Verified by frame.
- Project items may sit inside bins: walk `rootItem` recursively before using them.
- With the bridge down, the newest auto-save (gzip XML) gives clips, times and timeline label colors read-only; ExtendScript does not expose timeline-clip labels.
- Particle overlays: tint on black, multiply by a feathered face mask, then Screen in Premiere so the user can still edit them.
- Give each parallel worker its own scratchpad subfolder. Very long Bash heredocs get truncated: use Write.
