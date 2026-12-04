# Color — reference, not rules

## A-roll grade (observed, Sony S-Log3 footage)
Three stacked Lumetri Color instances, LUTs from `<RESOURCES_ROOT>\CINEMATIC_LUTS_V5\`:
| Layer | Creative LUT | Intensity | Notes |
|---|---|---|---|
| 1 | 3D LUTs (3DL)/06 - Blackmagic BMDFilm/Bill and Ted Face the Music - BMDFilm.3dl | ~27 | look |
| 2 | Emotive Color (Eddy Bardales Bonilla)/GHAlex V4/.../GHAlex Tungsten - Eddy Bardales Bonilla.cube | ~87 | warm skin |
| 3 | 3D LUTs (3DL)/10 - Utility/Sony S-Log3 to Rec.709/U-SONY-S-LOG3-V1-LTR.3dl | ~30 | conversion + basic: temp -5, highlights -28, shadows +5, blacks +54 |

Read the grade of the current project before proposing; footage, camera and LUT pack may differ.

## Gaps to look for
- B-roll and stock usually carry no grade → mismatch with the warm A-roll. Propose a light matching look.
- Skin tones are the priority in beauty content: warm, clean, not orange.

## Reading color via MCP
- `list_clip_effects` returns huge Lumetri blobs. Extract only: LUT file name, intensity, non-zero basic values.

## Learned default
- Sony S-Log3 salon footage: use the confirmed 3-layer Lumetri stack in `color-learned.md` (user pastes it from Secuencia 05 v2).
