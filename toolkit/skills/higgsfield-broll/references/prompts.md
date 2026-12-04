# Higgsfield B-roll prompts

## When to suggest AI instead of stock
- The shot must show the client's specific product, service result or setting and stock is generic or off-brand.
- Envato returned nothing usable after 2–3 searches (e.g. "3D nails" in the salon client).
- Abstract/hero moments: product reveal, slow-motion detail, impossible camera moves.

## Default model and cost
- `seedance_2_0_mini --aspect_ratio 9:16 --resolution 720p --duration 5` ≈ 5 credits (budget ≤ 6/clip).
- Check first: `higgsfield generate cost <model> --prompt "…" <args>` (the CLI requires --prompt; `higgsfield model get <model>` lists params); then `higgsfield generate create <model> --prompt "…" <args> --wait`.
- Higher-quality models only if the user asks or approves the extra cost.

## Prompt structure (English)
`[subject + detail], [action], [setting/background], [camera: angle + movement], [lighting], [style: realistic, shallow depth of field], vertical 9:16`
- One action per clip; describe the camera move (slow push-in, orbit, top-down) because it becomes the B-roll motion.
- Match the A-roll: same light temperature (warm interior / daylight) and palette from the style.
- Negative cues as plain words ("no text, no logos, no extra fingers").

## Example (salon)
"Close-up of a woman's hand with long almond acrylic nails decorated with 3D flowers and crystals, slowly turning the hand, soft beige background, slow push-in, warm soft light, realistic, shallow depth of field, vertical 9:16, no text"
