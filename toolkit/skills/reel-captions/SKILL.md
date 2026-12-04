---
name: reel-captions
description: "Trigger: subtítulos, captions, CTA, emojis, Remotion. Build sequence-time transcripts and render caption/CTA/emoji overlays in Remotion for Heaven Edit."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Produce rendered ProRes 4444 overlays (captions, CTA, emojis) that the director places on V4/V5. Usable by the `caption-maker` agent; never touches Premiere.

## Hard Rules
- Captions follow the words as spoken; `corrections` only fix spelling/punctuation and page breaks.
- Look (colors, shine, keywords, position) comes from the active `estilo-<area>`; CTA text from the script.
- Emojis only when the director says the user approved them.
- Always render to a NEW filename (Premiere caches open files).

## Execution Steps
1. Sequence-time transcript: re-transcribe the cut's audio or `scripts/seq_transcript.mjs`; fix words that straddle cuts.
2. Add/update the composition in the client's Remotion project (`assets/remotion/` templates), typecheck.
3. Preview pages (node) and a still over a clean frame.
4. Render ProRes 4444 with alpha; return file paths, durations and the page list.

## Output Contract
- Rendered file paths + duration, caption pages (text/keyword/time), CTA text.

## References
- references/remotion.md — transcripts, captions props, CTA, render and placement
- scripts/seq_transcript.mjs
- assets/remotion/ — Captions.tsx, Composition.tsx (CTA), Emojis.tsx
