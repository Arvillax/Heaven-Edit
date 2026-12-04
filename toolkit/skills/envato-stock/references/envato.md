# Envato stock: search, pick, download (validated)

User has an Envato Elements account. Downloads license automatically. Vertical clips first. Subjects, look and terms come from the active `estilo-<area>/references/stock.md`.

## 1. Search (built-in browser, classic site)
Logged-in Chrome redirects to `app.envato.com`, where the extractor finds nothing. Search in the built-in browser (`mcp__Claude_Browser__*`):
`https://elements.envato.com/es/stock-video/<terms-with-dashes>/orientation-vertical`
One search per script idea (e.g. `latina-woman-touching-face-skin`). Batch navigate + extract:
```js
await new Promise(r=>setTimeout(r,2500));const seen=new Set();const o=[];
for(const a of document.querySelectorAll('a[href]')){if(!/-[A-Z0-9]{7}$/.test(a.href)||seen.has(a.href))continue;
let c=a;for(let i=0;i<5&&c&&!c.querySelector('img');i++)c=c.parentElement;const img=c&&c.querySelector('img');if(!img)continue;
seen.add(a.href);o.push(a.href.split('/').pop()+' '+img.src)}o.slice(0,8).join('\n')
```
Each line = `<slug-ID> <thumbnail URL>`. Titles lie about content: always look at thumbnails.
Music: `https://elements.envato.com/es/audio/royalty-free-music/<terms>` (titles + durations only).

## 2. Show candidates
Write `slug url` lines to a file and run:
`node ~/.claude/skills/envato-stock/scripts/thumb_sheet.mjs <list.txt> "<project>/render/candidatos-<name>.png"`
View it, pick per phrase (reason: subject, latina, glam, fits the line), send the sheet with `SendUserFile` and the picks as a table. Let the user swap picks.

## 3. Download (Claude in Chrome, one at a time)
- Brave blocks extension-started downloads: use Chrome. `list_connected_browsers` → `tabs_context_mcp {createIfEmpty:true}`.
- Per item: navigate `https://elements.envato.com/<slug-ID>` → wait 3–4 s → click the first button whose text matches `/^\s*Descargar\s*(\d|4K|HD)/` (music: `/^\s*Descargar\s*$/`, the page may need a 6 s wait) → wait ~8 s.
- Chrome blocks "multiple downloads" if clicked fast: confirm each file appeared in `~/Downloads` (ignore Office `~*.tmp`) before the next; retry blocked ones one by one.
- The extension cannot read signed download URLs (privacy block): never try to extract them.
- File names differ from the slug (Envato uses its own title + date); match by order/size.

## 4. Place files
- Clips → `<project>/material/stocks/` (skip if an identical file already exists: `cmp -s`).
- Storage rule: stock clips and music NEVER go to `<RESOURCES_ROOT>`; only new SFX go to `<RESOURCES_ROOT>\SFX\<category>`.
- Music zip → `<project>/material/songs/`, unzip into its own folder; pick the version that covers the video length (60 s for ~35 s videos, fade at the end).
- `ffprobe -show_entries stream=codec_type,width,height` each clip: if it has audio → `ffmpeg -i in -an -c:v copy <name>-sin-audio.mp4` and import that copy. 2160x3840 / 2160x4096 → scale 50 in a 1080x1920 sequence; 1080x1920 → 100.
