# Color ledger — Lumetri stacks per camera profile

LUT pack: `<RESOURCES_ROOT>\CINEMATIC_LUTS_V5` (find files with `python -I scripts/lut_index.py --find "<name>"`).
Read a clip's stack with `list_clip_effects` → file → `node scripts/lumetri_summary.mjs <file>`.
Apply: the MCP cannot load Creative Looks reliably → give the user the exact paste (source clip, Ctrl+Alt+V, Lumetri only, uncheck Motion). Propose a stack as default once seen in ≥ 2 videos for the same profile.

## Sony S-Log3 · salon interior, warm practical lights (the salon client)
Stack (A-roll, 3 Lumetri layers, in order) — Secuencia 05 v2 (2026-11-24) + pasted by the user on Secuencia 06 v2 A-roll (2026-11-25) · seen 2 · confirmed → propose it as the default for S-Log3 salon footage
1. Creative Look `3D LUTs (3DL)/06 - Blackmagic BMDFilm/Bill and Ted Face the Music - BMDFilm.3dl` @ 26.7 %
2. Creative Look `Emotive Color (Eddy Bardales Bonilla)/GHAlex V4/Color Conversions/GHAlex Tungsten - Eddy Bardales Bonilla.cube` @ 100 %
3. Basic: Temperature −5, Highlights −27.9, Shadows +4.7, Blacks +53.8 · Creative Look `3D LUTs (3DL)/10 - Utility/Sony S-Log3 to Rec.709/U-SONY-S-LOG3-V1-LTR.3dl` @ 30.2 %
B-roll: not graded in 05 v2 (stock is already Rec.709).

Note: the project imported the LUTs from an older local LUT copy; the same files exist in `<RESOURCES_ROOT>\CINEMATIC_LUTS_V5`.
