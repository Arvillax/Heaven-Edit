---
name: estilo-salon
description: "Trigger: salón de belleza, uñas, maquillaje, peluquería. Editing style for beauty-salon reels: stock, Higgsfield, motion, pacing, music, color and captions, used by heaven-edit."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Style profile for beauty businesses (nails, makeup, hair, spa). The director `heaven-edit` loads it and passes the relevant parts to each labor; it holds no mechanics.

## Hard Rules
- Confirmed lessons in `references/learned.md` win over ranges in `references/style.md`.
- Color default for Sony S-Log3 salon footage: the confirmed 3-layer Lumetri stack (`references/color-learned.md`); the user pastes it.
- Emojis and Higgsfield generation: propose, show cost, ask first.
- Business name from the transcript; brand colors from the logo.

## Execution Steps
1. Director reads `style.md` + `learned.md` before planning.
2. Stock briefs use `stock.md`; AI proposals use `higgsfield.md`; captions use the caption section of `style.md`.
3. After a sync, new salon lessons go to `learned.md` / `color-learned.md`; confirmed ones get promoted into `style.md`, `stock.md`, `higgsfield.md`, `color.md`.

## Output Contract
- None of its own; it shapes the director's plan and the agents' briefs.

## References
- references/style.md — format, hook, motion, B-roll, overlays, audio, end card, captions, emojis
- references/stock.md — Envato searches and look
- references/higgsfield.md — when/how to propose AI shots
- references/color.md, color-learned.md — grade
- references/learned.md — lessons ledger
- references/recipe-observed.md, audio-observed.md — full observations from past salon edits (ranges, SFX density, packs)
