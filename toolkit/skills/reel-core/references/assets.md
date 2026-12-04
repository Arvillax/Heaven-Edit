# Assets — where to look (paths vary per client)

## Locate per project
1. Project root = folder above the `.prproj` (from `verify_premiere_connection` → `project.path`).
2. Search, don't assume: `find "<root>" -maxdepth 4 -type d -iname '*overlay*' -o -iname '*sfx*' -o -iname '*songs*' -o -iname '*stock*'`.
3. If overlays or SFX are not found, ASK the user for the path. Never invent files.

## Observed layout (a client, <CLIENTS_ROOT>\<client>)
| Folder | Content |
|---|---|
| `footage/` | A-roll camera files (C03xx.MP4) |
| `material/` | Logo png, end-card background, brand video |
| `material/songs/` | Music packs + voice wavs (Adobe Podcast `-esv2-` versions) |
| `material/stocks/` | Envato / Pinterest / Higgsfield B-roll |
| `premier/Premiere Composer Files/` | Composer audio (Swoosh) and AEGraphics (Generated Light Leak) |
| `premier/Transcript Studio Assets/` | `transcript.json`, caption .mov renders |
| `render/` | Exports and transcript JSON copies |
| `.heaven-edit/` | Learning state: `state.json`, `snapshots/*.json`, diffs |

## Shared resources: `<RESOURCES_ROOT>` (SSD) — primary location
| Folder | Content |
|---|---|
| `Overlays/` | Film burns, light leaks, Reel/Flash Transition |
| `SFX/` | SFX by category (`1.- Whoosh`, `2.- Riser`, `11.- Ding`, `21.- Pops`, `6.- Positivos`, …) + loose hits (Boom Hit, Riser 1/2) |
| `Backgrounds/` | End-card backgrounds |
| `CINEMATIC_LUTS_V5/` | All color LUTs (catalog: `scripts/lut_index.py`) |
- Import new assets from here. Older projects import copies from `~/Documents/Recursos 2026`, `~/Downloads/Recursos 2026-…` and an older local LUT copy; never relink them without asking.
- Goal: frequently used, fast-to-find assets only.
- Save into Recursos: ONLY new sound effects (into the right `SFX/<category>`). Never songs.
- Never save into Recursos: stock, images, songs, sequences → they go to the project (`material/stocks`, `material/songs`, `material/`).
- Anything else that seems worth keeping in Recursos: ask the user first.

## Business name and brand
- Never hardcode the business. Read it from the script / transcript: `premier/Transcript Studio Assets/transcript.json` or `render/*.json` (Premiere transcript format: `segments[].words[] {text, start, duration}` in sequence time). Look for "Soy … de <name>", "Te espero en <name>".
- Brand colors: sample the client's logo png (ffmpeg rgba average of opaque pixels); use the darker tone on light backgrounds.

## Generating / sourcing
- Stock: Envato Elements (user has an account), full flow in envato.md; free fallback Pexels / Mixkit.
- Higgsfield CLI (`higgsfield`, not `hf`): check `higgsfield generate cost` first; default budget ≤6 credits/clip → `seedance_2_0_mini --aspect_ratio 9:16 --resolution 720p --duration 5` (5 credits). Content-filter rejections (`ip_detected`) are refunded; simplify the prompt.
- Remotion project for overlays: render ProRes 4444 with alpha (see remotion.md).
