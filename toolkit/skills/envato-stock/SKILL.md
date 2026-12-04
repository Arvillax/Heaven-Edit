---
name: envato-stock
description: "Trigger: buscar stocks, Envato, B-roll, descargar clips o música de Envato. Search, pick and download Envato Elements stock for Heaven Edit."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Find stock for each script idea, show a numbered sheet with suggested picks, and download approved items into the project. Usable by the `envato-scout` agent; never touches Premiere.

## Hard Rules
- Search terms, preferred subjects and backgrounds to avoid come from the active `estilo-<area>` (`references/stock.md` there).
- Search on the classic site in the built-in browser; download in Claude in Chrome, one item at a time, confirming each file in `~/Downloads`.
- Never extract signed download URLs. Brave does not work.
- Clips → `<project>/material/stocks`, music → `<project>/material/songs`. Never into `<RESOURCES_ROOT>` (only new SFX may go there).
- Strip audio from clips that have it (`-sin-audio` copy). Report resolution (4K → scale 50, HD vertical → 100, horizontal → reframe).

## Execution Steps
1. One search per script idea (vertical first); extractor JS in `references/envato.md`.
2. `scripts/thumb_sheet.mjs` → `<project>/render/candidatos-<name>.png`; view it.
3. Suggest one pick per phrase with a reason; return sheet + picks.
4. After approval: download, move, strip audio, probe; return file paths and specs.

## Output Contract
- Sheet path, pick table (#, slug, phrase, reason); then placed files with resolution/fps/audio.

## References
- references/envato.md — search URLs, extractor, download flow, placement
- scripts/thumb_sheet.mjs
