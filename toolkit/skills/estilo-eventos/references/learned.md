# Lessons ledger — event recaps

## event-client birthday recap (quinceañera, Nov 2026) — draft1 → draft4
- User rule: recaps are 1080x1920 and clips just go to scale 50 (confirmed).
- User removed repeated/weak shots and C3501; asked "solo corre los videos" → close gaps by sliding only.
- User built the color as ONE adjustment layer with two Lumetri (after first asking for PRE/POST layers) — confirmed.
- User asked for a 50→55 % push-in on every shot except the speed-ramped one (C3506) — confirmed.
- "Más dinámico" → went from 3 to 11 overlay transitions with whooshes; awaiting user listening.
- Draft1 was −9.5 LUFS: music at 0 dB clip gain is too hot; −4.5 dB on music gave −14 LUFS.
- Client end-card audio + music outro clipped at 0 dBFS → fade music under the card.
- Speeches (C3462–C3485) were skipped and the user did not bring them back.

## event-client tree-lighting recap (corporate event, Nov 2026) — draft1 → draft3
- Gear-first chronology worked: empty venue/LED/moving heads/consoles (shot last on camera) go in Act 1 even if filmed at the end; the user confirmed "empty venue first, then people".
- User rule repeated: 1080x1920 sequence, footage only at scale 50 (confirmed again).
- Music: user rejected the reused birthday song and the first 4 Envato picks; chose "Funk Rock" by Diamond_Tunes (120 BPM, Short_1 68 s, drop at 14.8 s). Open candidates in Chrome tabs for the user to listen; they pick by ear.
- Climax = the tree switching on (C6055 at 12.8 s src), placed on a downbeat (30.5 s) with a Boom Hit + Riser 2 + burn overlay; cold sparklers and confetti right after.
- Corporate events: skip speeches and hugs; crowd filming the LED wall with phones sells the gear.
- Levels that hit −14.2 LUFS / TP −1.5: music 0.1445 (≈ −1.8 dB), Boom Hit on drop 0.1, on the climax 0.075 (stacked with riser + music it clipped at 0.1).
- A low-res ffmpeg animatic (540x960, music + end card) before building in Premiere gave a fast cut approval.
- User: don't repeat the full-length texture across videos. Birthday used `Dust & Scratches (1)`; tree-lighting uses `Dust & Scratches (3)` (looped 5x, crop 1215x2160 → 1080x1920, luma-alpha ProRes 4444, 40 %). Track which texture each job used and pick a new one.
- User created the adjustment layer and placed it on V2 (0 → end-card start) themself before asking for the Lumetri.
- User revision (draft3 → draft4): the user graded with the adjustment layer (split at the climax cuts), swapped the ending (removed C6075/C6087/C6081, added C6082/C6083), removed C5998/C6020/C6050/C6052, slid the music to start at 1.54 s, and left 3 gaps; "organizar" = close gaps. Final recap is 44.6 s.
- Climax SFX (hit + riser on the tree lighting) belong to the VISUAL event, not the music: move them with their cut when closing gaps. Only the drop hit/riser are music-locked.
- Closing gaps that are not beat multiples moves the drop cut off the musical drop (here 1 beat early): flag it to the user, don't fix silently.
- Revision draft4 → draft5: the user replaced C5984+C6018 and C6017+C6024 with their own nested sequences (03, 02) and asked "solo corre la secuencia" → same gap-closing pass; final recap 43.3 s. The user prefers to build some moments as their own nests: treat nested sequences on V1 as shots (move only).
- Texture request "otro que no hemos usado o varios diferentes" → one texture per act on V3 at 40 %: Act1 VHS (TV VHS Overlay 2, gray base crushed with curves 0.24/0 0.45/0.7 so only lines/noise stay), Act2 Dust & Scratches (1), Act3 analog-film-glitch (purple leak). Horizontal 1920x1080 packs: center crop 9:16 + luma-alpha ProRes 4444, looped with -stream_loop to the act length. Check alpha mean: a VHS with a gray floor gave 44 % alpha (veil) before crushing.
- The user adds Premiere Composer "Gráfico" transitions + "Swoosh Transition" on V4/V5/A3/A4 while I work; a stray one past the end extends `export_sequence` entire.
- Music presentation rule (user, Nov 2026): ALWAYS present song options as open Chrome tabs (one per candidate) so the user listens and picks; never a text-only list.
- Christmas events: the user later switched the music from funk-rock to "jingle rock" (Christmas rock with sleigh bells); search Envato "christmas rock" + "jingle bells rock".
- Final song for the tree recap: "Rock Metal navideño" by Antracto (40 s, 192 BPM, half-time 96, builds 0–5 s, full from ~14 s, break ~34 s). Placed at 0.21 s so its bar at 14.24 s lands on the drop hit (14.43 s); ends naturally under the end card. Heavily mastered metal: music level 0.077 (≈ −7.3 dB) gave −14.0 LUFS / TP −1.6 (0.1445 gave −8.5 LUFS and clipped).
- The user's progression for Christmas gear recaps: funk-rock → jingle rock → Christmas heavy metal. Offer Christmas metal early next time.

### User's final pass on the tree recap (after draft8) — what they changed and why it matters
- Transitions: added Premiere Composer "Gráfico" transitions (vector motion + mirror/transform/alpha-adjust/directional blur/lens distortion) as PAIRS straddling a cut (≈0.13–0.29 s before + 0.15–0.29 s after), stacked on V3+V4 (+V5 on the opener and into the end card). Used on ~6 key cuts: opener (0.00), console→grandMA (6.05), drop→crowd (14.76), cymbal (19.73), Santa (30.24), dancing (32.24), into the card (37.29). My glitch/rough/burn overlays stayed on V4 alongside.
- Each graphic transition gets its own SFX on A4: "Transition Complex 14" at speed 1.6, "Swoosh Transition 28", "Swoosh 04 - 02" at speed 0.6 with a treble EQ ("Agudos").
- Removed the full-length texture on V3 entirely (V3 now holds graphic transitions). Texture is optional for this user once graphic transitions exist.
- Removed Riser 1 into the drop; kept the climax riser + both Boom Hits.
- Per-shot color: added "Color de Lumetri" on ~12 individual shots on top of the adjustment layer; the adjustment layer is split at the climax cuts with 2–4 Lumetri instances per piece (different looks per section).
- Warp Stabilizer ("Estabilizador de deformación") on handheld shots: grandMA screen (C6090) and the sparklers (C6055 2nd piece).
- Shots: replaced the unlit tree (C5984) with the host at the LED podium (C6015) at speed 2.0; added C6076 (scale 51, static) and C6083 (scale 50, static, no push-in); built two moments as nested sequences (drop and LED/laser section).
- Music edit: started the song at 0 with in-point 0.54 s (skips the quiet head), and made an internal edit at 28.74 s that jumps back 3.8 s in the song so the track lasts until the end of the card (song 40 s, video 42.7 s). Lesson: when a song is shorter than the video, extend it with a bar-aligned internal repeat, not a loop at the end.
- End card trimmed: in-point 0.63 s, card now 5.38 s (37.29–42.67). Total recap 42.7 s.
