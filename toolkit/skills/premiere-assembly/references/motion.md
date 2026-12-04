# Motion library — recipes for Premiere MCP

Which motions and how strong: decided by the active `estilo-<area>/references/style.md`. These are the mechanics.

## Common math
- Keyframe time is SOURCE time: `src = seqTime - clip.start + clip.inPoint` (stills: in-point ≈ 3600 s).
- Position uses normalized `[x, y]` (`add_keyframe … "Posición"`), pixels = normalized × (1080, 1920).
- Displayed image size at scale s: `W = srcW·s/100`, `H = srcH·s/100` (vertical 4K A-roll is 2160×3840 after rotation metadata).
- No exposed edges: `|posX_px − 540| ≤ (W − 1080)/2` and `|posY_px − 960| ≤ (H − 1920)/2` at every keyframe AND in between.
- Jump = two keys one frame apart (1 f = 0.0417 s at 23.976). `set_keyframe_interpolation` is broken: linear only; fake ease with an extra key at ~70 % time / ~90 % value.

## Recipes
| Motion | Recipe | Notes |
|---|---|---|
| Push-in | Escala 50 → 55–60 over the phrase | Slow and continuous reads as premium |
| Pull-out | Escala 66–73 → 55–59, Posición Y raised (face framed) and moving toward center as scale drops | Check edges at the END value |
| Punch-in / jump zoom | Two keys 1 f apart (e.g. 55 → 68), on a beat or a phrase change | Avoid mid-sentence (learned) |
| Pan (horizontal 4K in vertical) | Scale so H = 1920 (s = 1920/srcH·100, ×1.05 margin); Posición X keys from one edge limit to the other | Range: posX_px ∈ [1080 − W/2, W/2] |
| Tilt / vertical pan | Same on Y | Good on tall product shots |
| Reframe crop | Static scale > 100 + position on the subject (e.g. 140 on 4K) | Watch softness above ~150 % of native |
| Camera shake | Scale +5 % margin; Posición keys every 2 f, ±0.004–0.010 normalized, 6–12 f, back to center | Pair with a hit SFX |
| Whip pan | Fast Posición travel over 4–6 f + overlay transition (Glitch/Reel/Flash) straddling the cut; `apply_effect "Desenfoque direccional"` if it resolves | Prefer the overlay route (verified assets) |
| Speed ramp | `scripts/speed_ramp.py IN OUT --keys "t:speed,…" --smooth` → import the new file | MCP has no time remap; render, then place |
| User time-remap ramps | MCP cannot read/write Time Remapping (`get_keyframes` sees only Opacidad/Movimiento). Read them from the gzip .prproj / Auto-Save XML: `<TimeRemapping>` -> `<Keyframes>` "ticks,sourceSeconds,interp;" (254016000000 ticks/s; interp 6 linear, 7/8 Bezier). Speed = d(source)/d(time) | Keep those clips with `move_clip` (same track); `move_clip_to_track` re-inserts and loses the remap |
| Constant speed | `speed_change {clipId, speed}` | Re-trim duration after |
| Reverse | `reverse_clip` | Fine for B-roll loops |
| Freeze frame | `export_frame` (png) → import → place, `trim_clip {duration}` | Add a flash/whoosh |
| Rotate sideways stock | Rotación ±90 + scale to fill | From the 05 v2 flag background |

## Verify every motion
- Read back with `get_keyframes` / `get_clip_properties`.
- Spot-check frames with `export_frame {sequenceId, time, outputPath}` at start, middle and end of the move (look for black edges).
