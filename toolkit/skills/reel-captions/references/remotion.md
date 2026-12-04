# Remotion overlays (captions, CTA, emojis)

Project per client, e.g. `<CLIENTS_ROOT>\<client>\remotion-maquillaje`. Templates: `assets/remotion/` (copy into `src/`, register in `src/Root.tsx`, `"resolveJsonModule": true` in tsconfig).

## New project
```bash
npx create-video@latest --yes --blank --no-tailwind <project>
cd <project> && npx remotion add @remotion/google-fonts
```

## Sequence-time transcript (captions must match the edited timeline)
- Premiere transcript export (`render/*.json`, Transcript Studio `transcript.json`) is already in sequence time: copy to `src/data/`.
- After a script cut, build it from the whisper transcripts (source time) + the cut clips:
  `node ~/.claude/skills/reel-captions/scripts/seq_transcript.mjs <clips.json> <out.json>`
  `clips.json` = `[{"transcript":"<path>/C0329.json","start":0,"inPoint":62.02,"outPoint":65.61}, ...]` from `get_clip_properties` of each V1 clip (start = sequence time, in/out = source).
- Whisper may miss short words at clip heads ("Y no"): compare against the script and insert words by hand.

## Captions.tsx
One `<Composition>` per video (`id`, `durationInFrames` = A-roll end × 23.976), props:
- `transcript`: key into the `TRANSCRIPTS` map (add an import per video).
- `corrections`: exact transcript word → shown word. Never rewrite what the speaker said to match the script (user fixed "acrílicas" back to "acrílico"). Fix spelling ("profecional"), digits ("2." → "dos."), and add/remove punctuation to control page breaks (`"maquillaje": "maquillaje."`). Use `"tres": "3"` when a word is a keyword elsewhere but should stay small.
- `keywords`: lowercase, no punctuation; big highlighted word of each page.
- `textColor` white, `keywordColor` brand tone, `top` 1060, `maxWordsPerPage` 3.
- `shine: true` → glowing white words + metallic keyword with a sweep; `keywordEdgeColor` = gradient edges. the salon client (estilo-salon) gold: `keywordColor "#ECC972"`, `keywordEdgeColor "#CA9E41"` (taupe `#D8BFA4` looked dull, `#FFD23F` too yellow).
Preview pages before rendering by re-implementing buildPages in a quick node one-liner, or render stills.

## CTA (Composition.tsx) and Emojis (Emojis.tsx, situational: ask first)
CTA props: `text` (from the script's call to action), `color`/`lineColor` sampled from the logo (dark tone on light end-card backgrounds), `top` 1280. Render with `--props='{"text":"Agenda tu cita","color":"#3c3226","lineColor":"#b39a82","top":1280}'`.

## Check, render, place
- Still: `npx remotion still <Id> s.png --frame=<n> --image-format=png`; composite over a CLEAN frame (stock source or flat color), never over a draft that already has captions. ffmpeg on 10-bit ProRes sources needs `format=yuv420p` first.
- Render: `npx remotion render <Id> out/<name>.mov --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png`.
- Always a NEW filename per version (Premiere caches open files), import, `add_to_timeline` with `linkAudio:false` (captions V5, CTA V4 after the logo lands), then export a new draft and check frames.

## Fixed bugs (keep in templates)
- Two words with the same start time → duplicate React keys → stale words stay on screen. Keys are `page.startMs + index`.
