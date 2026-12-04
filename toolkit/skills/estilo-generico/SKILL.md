---
name: estilo-generico
description: "Trigger: contenido sin estilo propio, área nueva, video genérico. Default editing style (pacing, motion, stock, Higgsfield, captions) for any content type, used by heaven-edit until an area style exists."
license: Apache-2.0
metadata:
  author: "user"
  version: "1.0"
---

## Activation Contract
Fallback style for any area without its own `estilo-<area>` skill (restaurant, real estate, podcast, product, events…). Also the template copied when a new area style is created.

## Hard Rules
- Pick the row of `references/style.md` that matches the content type; adapt, don't copy.
- Record every decision and lesson of this job in `<root>/.heaven-edit/estilo-<area>-draft.md`.
- At the end of the job the director creates `estilo-<area>` from this template plus the draft (reel-core `learning.md` → New areas).

## Execution Steps
1. Identify the content type and platform; ask one question only if it changes the plan.
2. Use `style.md`, `stock.md`, `higgsfield.md` for the briefs.
3. Keep the draft updated; hand it to the director at close.

## Output Contract
- None of its own; shapes the director's plan and agent briefs.

## References
- references/style.md — format and pacing by content type
- references/stock.md — generic search rules
- references/higgsfield.md — when to propose AI shots
- references/learned.md — area-agnostic lessons
