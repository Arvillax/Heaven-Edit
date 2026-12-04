# Color for event recaps

## Setup (user's choice)
- One adjustment layer above V1 shots, below texture/overlay tracks, spanning the shots (end where the client end card starts).
- Two Lumetri Color instances on it:
  1. Basic → Input LUT: camera log → Rec709.
  2. Creative → Look: creative LUT (~70 % intensity as a start).
- Spanish Premiere: the MCP cannot write LUT paths. Apply Lumetri empty and give the user the exact .cube paths; never retry `apply_lut` (stacks Lumetri).

## Detect the log
- Sony XML sidecar (`C####M01.XML`): `CaptureGammaEquation` / `CaptureColorPrimaries` (first job: ILCE-7M4, s-log3 / s-gamut3).

## LUTs that worked (<RESOURCES_ROOT>\CINEMATIC_LUTS_V5)
- Conversion: `Slog3\blockbuster-luts…\PGS _ Blockbuster\Utility Log to Rec 709\Sony\Slog 3\Sony Slog 3 to Rec 709 _ V1.cube`.
- Creative (chosen): `PACK LUTS - AURAPRODS\…\LUTS\ALTO CONTRASTE_REC709.cube` — deep blacks, saturated LEDs, warm skin; fits rock/funk + gear.
- Runners-up: PGS Documentary (Rec709) 02 (clean), PGS Hipster 06 (teal).

## Choosing a look
- Preview offline: ffmpeg `lut3d` conversion LUT + candidate on 3 frames (LED/gear, hero, party) → one grid sheet for the user. Only use the "Rec709" variants of creative packs.

## Learned on the tree recap (Nov 2026)
- The user graded with the V2 adjustment layer split at the climax cuts (2–4 Lumetri per piece) plus per-shot "Color de Lumetri" on ~12 shots for matching. Expect shot-level corrections on top of the global look; never remove them when sliding or replacing shots (replace_clip keeps effects).
