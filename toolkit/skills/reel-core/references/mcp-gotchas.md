# Premiere MCP gotchas (verified on Premiere 26.5, adobe-premiere-pro-mcp 1.2.11, Spanish UI)

## Timeline placement
| Tool / area | Problem | Safe workaround |
|---|---|---|
| `add_to_timeline` audio | Linked audio goes to the audio track with the SAME index as the video track (can overwrite the voice); `linkAudio:false` then deletes it, leaving a hole | B-roll/overlays: strip audio first (`ffmpeg -an -c:v copy`) and check `unlinkedAudioRemoved:0`. A-roll in a cut: place on track 0 of an EMPTY duplicate so video+voice stay linked |
| `add_to_timeline` source in/out | `sourceOutPoint` is exclusive (1 frame short); in-point sometimes lands 1 frame early | Snap in/out to whole frames, pass `out + 1 frame`; read back with `get_clip_properties` (source in/out) |
| Consecutive ranges from one take | Separate placements can repeat a frame | Merge source-contiguous ranges into one placement |
| Overwrite over a longer clip | Leaves a 1-frame scrap (video AND audio) | `list_sequence_tracks`, then `remove_from_timeline {deleteMode:"lift"}` on the scraps |
| Placed clips | Motion resets to defaults (scale 100) | 4K source in 1080x1920 → scale 50; `set_clip_properties` / `set_clip_properties_batch` |
| Stills (png) | 5 s default, in-point ~3600 s | `trim_clip {duration}`; keyframe times = that in-point + offset |
| `split_clip` | `splitTime` is relative to the clip start | Avoid; rebuild from source ranges or animate with keyframes |
| `create_sequence` | Ignores frame rate | `duplicate_sequence` (`clearContents:true` for an empty copy) |

## Effects and keyframes
| Tool / area | Problem | Safe workaround |
|---|---|---|
| `set_keyframe_interpolation` | Reports success but writes garbage (scale ≈ 0) | Never use. Simulate ease with an extra key (~70 % time, ~90 % value) or leave Ease In/Out to the user |
| Keyframes | Times are in SOURCE time | `sourceTime = sequenceTime - clip.start + clip.inPoint` |
| `add_keyframe` | Works; overwrites an existing key at the same time | Preferred for Scale/Position/Rotation/Opacity/Volume Level (English names resolve to Spanish) |
| Position | Normalized [x, y] | ±0.03 ≈ ±32 px |
| Volume Level | Linear gain | dB = 20*log10(v) + 15 (0.1778 = 0 dB, 0.0891 ≈ -6, 0.0305 ≈ -15, 0.0183 ≈ -20, 0 = silence) |
| `set_blend_mode` / "Modo de fusión" | `set_blend_mode` fails on Spanish Premiere; numeric codes via `set_effect_property` are unreliable on Premiere 27 (22 acted as Add, 20 as Normal) | Light leaks/burns: pre-render ProRes 4444 with alpha = luma (ffmpeg alphamerge) and composite Normal at 45-60 % opacity |
| `add_transition_to_clip` | Lands on the clip END even with position start, one-sided: fades to black | QE `addTransition(t,false,'12','0',0.5,false,true)` (director-lessons 12); check blackdetect on the export |
| Screen blend mode (26.5.3) | Numeric enum: Normal 18, Screen 22 | Opacity `properties[1].setValue(22,true)`, verify with a frame |
| `list_clip_effects` | Lumetri blobs make output huge | Summarize; delegate wide inventories to a read-only subagent. LUTs cannot be loaded via MCP: user pastes Lumetri attributes (Ctrl+Alt+V) |

## Import, tracks, placement (Premiere 27)
| Tool / area | Problem | Safe workaround |
|---|---|---|
| `import_folder` | Fails: "targetBin.importFiles is not a function" | `import_media` one file per call, sequentially |
| Parallel `import_media` | Hung the ExtendScript thread; some HEVC imports open a modal popup (window title "OS_PopupWindow") | One import at a time; if the bridge stops, check `Get-Process 'Adobe Premiere Pro'` (StartTime, MainWindowTitle) before asking the user |
| `add_to_timeline_batch` | Duration = out - in (not exclusive); later clips overwrite the extra frame | Place in timeline order with out = in + slot + 1 f; when re-placing one clip after its neighbours use out = in + slot |
| Batch on V1 with linkAudio:false | The linked audio first lands on A1 (same index) and its removal CUTS whatever was on A1 (whooshes got chopped) | Keep A1 free of SFX when placing video on V1 (SFX on A2+), or re-place SFX after the video batch |
| Exact out in batch | Some clips land 1 frame short when out = in + slot | Read back and `trim_clip {duration}` to the slot |
| `move_clip` | Does NOT snap to frames: a newTime like 30.8642 leaves the clip ~0.03 ms off the grid; Premiere then hides it and it cannot be selected (offset survives later ripples) | Always pass exact frame times n*1001/24000 (e.g. 726 -> 30.28025), then `get_clip_properties` and check start/fr is an integer |
| Closing many gaps (slide clips) | 80+ sequential `move_clip` calls; parallel calls can overwrite neighbours | `execute_extendscript` with `(function(){...return x;})()` (a bare expression returns "undefined"): find each item by `nodeId`, then `item.move(t)`, where `t = new Time()` and `t.ticks = String(targetFrame*10594584000 - Number(item.start.ticks))` (relative offset, frame-exact at 23.976). Move in ascending target order and verify `start.ticks` in the same script. Keeps in/out, effects and keyframes |
| Two clips overlapping on ONE track | Premiere 27 let a V3 clip be extended over another V3 clip (C6340 over a film burn): one becomes invisible and unselectable ("ghost") | Keep overlays on their own top track (V4); if it happens, rebuild the sequence clean (`duplicate_sequence clearContents` + batch from the readback) |
| 1-2 frame micro-clips in a batch | `add_to_timeline_batch` may place the WHOLE source clip (C6364 ran to 93.97 s) | Place micro-clips alone, read back, lift any remnant |
| Stale project items | Some items from a Premiere-AI rough cut place AUDIO ONLY (0.5 s) | Swap for an equivalent shot |
| `add_track position:"below"` | Inserts at index 0, shifting existing tracks down | Re-read `list_sequence_tracks` after adding |
| `add_adjustment_layer` | Only places an existing adjustment layer | User creates one once (File > New > Adjustment Layer) |
| `apply_lut` / `apply_effect "Input LUT"` (Spanish Premiere 26.5) | `apply_lut` adds Lumetri by its English name, then cannot find it ("added but could not be found"), and each retry stacks another Lumetri. `apply_effect` with the localized name "Color de Lumetri" works, but the Input LUT path is never written ("no Input LUT path") | Apply "Color de Lumetri" once with no parameters; the user picks the .cube in Lumetri > Basic Correction > Input LUT > Browse. There is no remove-effect tool, so to clean a stacked Lumetri lift the clip and place it again |

## Reading, project, export
| Tool / area | Problem | Safe workaround |
|---|---|---|
| `export_as_fcp_xml` | Opens a modal "Resultados de la conversión" (Gráfico, Composer, channel volume can't convert) → ExtendScript thread hangs, XML truncated, bridge dead until Premiere is quit | NEVER use for snapshots. Use `get_full_sequence_info` (JSON) instead |
| `export_frame` | "Illegal Parameter type" unless the sequence is active; opacity shows as PNG alpha | `set_active_sequence` first; read the alpha channel to check fades |
| Bridge drops mid-session | `bridge_unavailable` even with Premiere open | Ask the user to reopen Window > Extensions > MCP Bridge, then `verify_premiere_connection` |
| `list_project_items` | Output too large, saved to a file | Filter the saved file with node |
| `import_media` | Sometimes reports "bridge not running" but imported anyway | `verify_premiere_connection`, then check `list_project_items` before re-importing |
| `detect_silence` | Defaults -30 dB / 1.5 s | `noiseThresholdDb:-35, minDurationSeconds:0.35` |
| `read_sequence_captions` | Always returns 0 | Never use as a transcript source |
| Bridge timeout | All tools fail | Ask the user to save (Ctrl+S), restart Premiere, `verify_premiere_connection`, re-check edits |
| `export_sequence` | Async (Media Encoder) | Poll with ffprobe until duration appears; new filename per draft. If the reported `sequenceEnd` is unexpected, `list_sequence_tracks` (the user may have edited; a long music clip extends the export) |
| Remotion `.mov` overlays | Premiere places them 1 frame shorter | Render 1 extra frame if the last frame matters |

Rule: after EVERY write, read back and confirm the voice track and the original sequence are untouched. The user may edit the same sequence in parallel: re-read before assuming the layout.
