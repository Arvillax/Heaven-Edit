# Take selection rules (match_script.py)

1. Script → sentences (split on `. ! ?` and line breaks). Text is normalized: lowercase, no accents, no punctuation.
2. For each sentence, sliding windows of transcribed words (70–130 % of the sentence length, never crossing clips) are scored with `difflib` token ratio. Non-overlapping windows ≥ `--min-score` are the **takes**.
3. A take is rejected when:
   - it does not reach the end of the sentence (cut-off / false start);
   - a restart marker is said right after it, same breath (≤ 3 words, pauses < 0.8 s): `perdón, otra vez, de nuevo, corta, corten, repito, me equivoqué, espera`.
4. Among valid takes, the **last one** within `--tie` of the best score wins (people repeat after a mistake).
5. The winning take is trimmed to its first/last word that matches the script, then split into ranges at:
   - pauses between words > `--max-gap`;
   - fillers not in the script (`eh, ehm, em, mm, ah, uh, um, este`).
   Each range gets `--pad` seconds on both edges; overlapping ranges merge.

## Params
| Flag | Default | Raise when | Lower when |
|---|---|---|---|
| `--min-score` | 0.75 | wrong takes are matched | good takes show as uncovered (ad-libs, Whisper errors) |
| `--max-gap` | 0.35 s | cut feels choppy | pauses remain |
| `--pad` | 0.08 s | word starts/ends are clipped | breaths remain |
| `--tie` | 0.05 | — | an earlier, clearly better take should win |

## Known limits
- Whisper may "fix" a stumble in the text; the timing still exposes it as a pause → split by `--max-gap`.
- Repeated identical sentences in the script are matched independently; check the table.
- Cuts are word-boundary accurate, not frame-perfect: review the joins in Premiere.
