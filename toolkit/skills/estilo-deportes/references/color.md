# Color (Sony A7 IV S-Log3 / S-Gamut3)
- Approved: GHAlex V4 "GHAlex Tungsten - Eddy Bardales Bonilla.cube" as Lumetri Input LUT on an adjustment layer above V1 (below overlays). Warm, contrasty, brand colors intact.
- Avoid film-title LUTs (Bad Boys, Extraction): they push teal even through a correct S-Log3 -> LogC chain.
- Neutral fallback: "Slog 3 2024/Slog3 to LC-rec709.cube" + Lumetri contrast +15, saturation 125.
- Preview looks on real frames with ffmpeg lut3d before asking (ffmpeg drawtext crashes here: label in the reply).
