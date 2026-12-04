# Workflow

`SK=~/.claude/skills/reel-cut`, `W=<scratchpad>/script-cut/<sequence>`.

## 1. Inventory (read-only)
- `invoke_tool list_sequence_tracks {sequenceId}`.
- Pick the A-roll track (usually V1 + A1 with the voice). For each clip, in timeline order, record:
  `clipId, projectItemId, mediaPath, inPoint, outPoint, start` (in/out = SOURCE seconds).
- If `mediaPath` is missing, resolve it with `search_tools "project item media path"`.
- Save the script the user gave to `$W/script.txt` (UTF-8, one sentence or line per line is best).

## 2. Transcribe (one run per unique media file)
```
python -I $SK/scripts/transcribe.py "<mediaPath>" --out "$W/<n>.json" --model large-v3 --language es
```
- Transcribes the whole file; the matcher filters by in/out. Times are source time.
- Long files: run in background; CPU is ~real-time with `medium`, slow with `large-v3`.
- Extract audio first for speed: `ffmpeg -i "<media>" -vn -ac 1 -ar 16000 "$W/<n>.wav"`, transcribe the wav.
- Add real silences: `python -I $SK/scripts/silences.py "$W/<n>.wav" "$W/<n>.json"` (threshold = noise floor + 4 dB). Noisy rooms may yield 0 intervals; the matcher's word-duration cap still applies.
- Then write `$W/clips.json` = the inventory list with `"name"` and `"transcript": "$W/<n>.json"` per clip. Write paths with forward slashes (backslashes break in Python strings).
- Record each clip's Motion (`get_clip_properties`: scale/position) — new placements need the same values.

## 3. Match
```
python -I $SK/scripts/match_script.py --script "$W/script.txt" --clips "$W/clips.json" --out "$W/cutlist.json"
```
Exit 0 = all lines covered, 2 = some uncovered. Show the printed table to the user.
Optional cross-check of pauses: `invoke_tool detect_silence {mediaPath, noiseThresholdDb:-35, minDurationSeconds:0.35}`.

## 3b. Snap edges to real speech (before building)
Whisper word times drift 50-300 ms (word ends are often EARLY), so cutting on them clips syllables or keeps the tail of the previous sentence — the cut sounds abrupt. For every range:
1. `python -I $SK/scripts/refine_edges.py --cuts $W/cuts.json --out $W/refined.json` (cuts: name, wav, first-word start, last-word end).
2. When it reports a short silence (< 0.1 s) on an edge, dump the 20 ms energy profile ±0.6 s and pick the edge by eye: start inside the dip before the onset (keep ~0.05-0.15 s lead), end after the decay of the last word (nasals/fricatives "n", "s" ring 0.1-0.3 s past Whisper's end).
3. Rebuild the cut's audio from the wavs and check each join: head/tail of every segment should sit 10+ dB below speech level.

## 4. Build the new sequence (after user OK)
1. `invoke_tool duplicate_sequence {sequenceId, newName:"<name> - corte guion", clearContents:true}` → new id.
2. Build the placement list: snap every in/out to whole frames, and MERGE consecutive ranges that are contiguous in the same source clip (e.g. "Número uno" + "No te toques la cara" from one take). `cursor = 0` (in frames). For each cut in `cutlist.cuts` (script order), for each `[in, out]` in `ranges`:
   `invoke_tool add_to_timeline {sequenceId:new, projectItemId, trackIndex:0, time:cursor, insertMode:"overwrite", sourceInPoint:in, sourceOutPoint:out}` (out is exclusive)
   then `cursor += out - in`.
3. After placing all: `list_sequence_tracks` → every clip must start where the previous ends. Placement drifts ±1 frame either way: a 1-frame gap is fixed with `trim_clip {clipId, duration}` on the video AND audio clip; a 1-frame overlap is absorbed by the next overwrite.
   Then copy the source clip's Motion to all new clips in one call: `set_clip_properties_batch` (e.g. scale 50 for 4K footage in a 1080x1920 sequence).
4. Final read-back: `list_sequence_tracks` on the new sequence (count, total duration) and on the ORIGINAL (unchanged).

## 5. Report
New sequence name, durations (original vs new), number of ranges, uncovered lines, params used.
