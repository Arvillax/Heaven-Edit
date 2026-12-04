---
name: higgsfield-broll
description: "Trigger: generar video con IA, Higgsfield, toma imposible de stock, B-roll generado. Propose and generate AI B-roll clips with Higgsfield for Heaven Edit, cost first."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Suggest AI-generated shots where stock fails (brand-specific, impossible or too specific shots), price them, and generate only what the user approved. Usable by the `higgsfield-maker` agent; never touches Premiere. Generation mechanics: `higgsfield-generate` skill (CLI `higgsfield`).

## Hard Rules
- User rule beats the generic skill: always show the cost BEFORE generating; default budget ≤ 6 credits per clip.
- Never generate without the user's explicit OK (the director relays it). Agents return proposals only.
- Vertical 9:16, 5 s, 720p by default; prompts and when-to-suggest come from the active `estilo-<area>/references/higgsfield.md`.
- No real people's likeness, logos or trademarks; content-filter rejections are refunded — simplify the prompt.
- Generated files go to `<project>/material/stocks/` (never to `<RESOURCES_ROOT>`).

## Execution Steps
1. For each script line without a good stock pick, write a proposal: shot idea, prompt (English), model, duration, aspect, cost (`higgsfield generate cost …`).
2. Return the proposal table; stop.
3. After approval: `higgsfield generate create … --wait`, download to `material/stocks`, probe resolution/fps.
4. Return file paths; 720p clips need scale ~150 in a 1080×1920 sequence.

## Output Contract
- Proposals: #, line it covers, prompt, model, credits. After generation: files, resolution, credits spent.

## References
- references/prompts.md — prompt structure and defaults
- ~/.claude/skills/higgsfield-generate/ — CLI, models (`references/model-catalog.md`), prompt engineering
