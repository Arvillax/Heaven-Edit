"""Align transcripts to a script and build a cut list of the good takes.

Usage:
    python -I match_script.py --script script.txt --clips clips.json --out cutlist.json
        [--min-score 0.75] [--max-gap 0.35] [--pad 0.08] [--tie 0.05]

clips.json: list in TIMELINE order of
    {"clipId": "...", "projectItemId": "...", "mediaPath": "...",
     "inPoint": 0.0, "outPoint": 12.3, "transcript": "path/to/transcript.json"}
inPoint/outPoint are source times of the clip as used in the sequence (optional:
omit to use the whole media).

Rules (see references/take-selection.md):
  * Each script sentence is matched against windows of transcribed words.
  * Several takes of the same sentence -> keep the LAST take whose score is
    within --tie of the best one (speakers restart after a mistake).
  * Take edges are trimmed to the first/last word that matches the script.
  * Fillers not in the script and pauses longer than --max-gap split the take
    into sub-ranges, so silences and "ehh" are removed.
"""
import argparse
import json
import re
import sys
import unicodedata
from difflib import SequenceMatcher

FILLERS = {"eh", "ehh", "ehm", "em", "emm", "mm", "mmm", "hmm", "ah", "aah", "uh", "um", "este"}
NUMBERS = {"1": "uno", "2": "dos", "3": "tres", "4": "cuatro", "5": "cinco",
           "6": "seis", "7": "siete", "8": "ocho", "9": "nueve", "10": "diez", "un": "uno"}
RESTART_MARKERS = {"perdon", "otra vez", "de nuevo", "corta", "corten", "repito", "me equivoque", "espera"}


def norm(text):
    text = unicodedata.normalize("NFD", text.lower())
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = re.sub(r"[^\w\s]", " ", text)
    # Whisper writes "Número 1", scripts write "uno": compare as words
    return [NUMBERS.get(t, t) for t in text.split()]


def split_script(script):
    parts = re.split(r"(?<=[.!?¿¡])\s+|\n+", script)
    sentences = []
    for p in parts:
        p = p.strip()
        if norm(p):
            sentences.append(p)
    return sentences


def load_stream(clips):
    """Flat word stream across clips, restricted to each clip's in/out."""
    stream = []
    for ci, clip in enumerate(clips):
        with open(clip["transcript"], encoding="utf-8") as fh:
            data = json.load(fh)
        lo = clip.get("inPoint", 0.0)
        hi = clip.get("outPoint", float("inf"))
        silences = data.get("silences", [])
        words = data["words"]
        for k, w in enumerate(words):
            if w["start"] >= lo - 0.02 and w["end"] <= hi + 0.02:
                start, end = trim_silence(w["start"], w["end"], silences)
                nxt = words[k + 1]["start"] if k + 1 < len(words) else None
                start, end = cap_duration(w["w"], start, end, nxt)
                for tok in norm(w["w"]):
                    stream.append({"tok": tok, "start": start, "end": end, "p": w.get("p", 1.0), "clip": ci})
    return stream


def trim_silence(start, end, silences):
    """Keep the longest voiced part of a word (Whisper stretches words over pauses)."""
    pieces = [(start, end)]
    for s, e in silences:
        nxt = []
        for a, b in pieces:
            if e <= a or s >= b:
                nxt.append((a, b))
                continue
            if s > a:
                nxt.append((a, s))
            if e < b:
                nxt.append((e, b))
        pieces = nxt
    if not pieces:
        return start, end  # fully "silent" (quiet word): keep Whisper's timing
    a, b = max(pieces, key=lambda p: p[1] - p[0])
    return round(a, 3), round(b, 3)


def cap_duration(text, start, end, next_start):
    """Whisper can stretch a word over a pause or off-mic talk ("no" lasting 5 s).
    Cap it to a plausible length, keeping the side that touches the next word."""
    max_dur = 0.09 * len(text) + 0.45
    if end - start <= max_dur:
        return start, end
    if next_start is not None and next_start - end < 0.1:
        return round(end - max_dur, 3), end  # glued to the next word: pause was before
    return start, round(start + max_dur, 3)


def remove_overlaps(cuts):
    """Consecutive lines from the same clip can overlap through padding: split the overlap."""
    prev = None
    for c in cuts:
        if prev and prev["clipId"] == c["clipId"]:
            pa, pb = prev["ranges"][-1]
            ca, cb = c["ranges"][0]
            if ca < pb and ca >= pa:
                mid = round((ca + pb) / 2, 3)
                prev["ranges"][-1][1] = mid
                c["ranges"][0][0] = mid
        prev = c
    return cuts


def find_takes(sent_toks, stream, min_score):
    n = len(sent_toks)
    sent_set = set(sent_toks)
    lengths = range(max(1, int(n * 0.7)), int(n * 1.3) + 2)
    hits = []
    toks = [w["tok"] for w in stream]
    for i in range(len(stream)):
        if toks[i] not in sent_set:
            continue
        for L in lengths:
            j = i + L
            if j > len(stream):
                break
            if stream[j - 1]["clip"] != stream[i]["clip"]:
                break  # a take never crosses clips
            window = toks[i:j]
            if len(sent_set.intersection(window)) < 0.5 * len(sent_set):
                continue
            sm = SequenceMatcher(None, sent_toks, window, autojunk=False)
            score = sm.ratio()
            if score >= min_score:
                hits.append((score, i, j, sm))
    # greedy non-overlapping by score
    hits.sort(key=lambda h: -h[0])
    taken, used = [], []
    for score, i, j, sm in hits:
        if any(i < uj and ui < j for ui, uj in used):
            continue
        used.append((i, j))
        taken.append((score, i, j, sm))
    taken.sort(key=lambda h: h[1])
    return taken


def trim_to_matches(i, sm):
    blocks = [b for b in sm.get_matching_blocks() if b.size]
    first = i + blocks[0].b
    last = i + blocks[-1].b + blocks[-1].size  # exclusive
    # did the take reach the end of the sentence?
    complete = blocks[-1].a + blocks[-1].size >= len(sm.a) - 1
    return first, last, complete


def split_ranges(words, sent_set, max_gap, pad):
    ranges, cur = [], []
    for w in words:
        is_filler = w["tok"] in FILLERS and w["tok"] not in sent_set
        if is_filler:
            if cur:
                ranges.append(cur)
            cur = []
            continue
        if cur and w["start"] - cur[-1]["end"] > max_gap:
            ranges.append(cur)
            cur = []
        cur.append(w)
    if cur:
        ranges.append(cur)
    out = []
    for r in ranges:
        out.append([round(max(0.0, r[0]["start"] - pad), 3), round(r[-1]["end"] + pad, 3)])
    # merge ranges whose padding overlaps
    merged = []
    for a, b in out:
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return merged


def has_restart_after(stream, j, window=3, max_pause=0.8):
    """A restart marker spoken right after the take (same breath) rejects it."""
    following = []
    prev_end = stream[j - 1]["end"] if j > 0 else 0.0
    for w in stream[j:j + window]:
        if w["start"] - prev_end > max_pause or w["clip"] != stream[j - 1]["clip"]:
            break
        following.append(w["tok"])
        prev_end = w["end"]
    text = " ".join(following)
    return any(m in text for m in RESTART_MARKERS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--script", required=True)
    ap.add_argument("--clips", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--min-score", type=float, default=0.75)
    ap.add_argument("--max-gap", type=float, default=0.35)
    ap.add_argument("--pad", type=float, default=0.08)
    ap.add_argument("--tie", type=float, default=0.05)
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")

    with open(args.script, encoding="utf-8") as fh:
        sentences = split_script(fh.read())
    with open(args.clips, encoding="utf-8") as fh:
        clips = json.load(fh)
    stream = load_stream(clips)

    cuts, uncovered = [], []
    for li, sentence in enumerate(sentences, start=1):
        sent_toks = norm(sentence)
        takes = find_takes(sent_toks, stream, args.min_score)
        candidates = []
        for score, i, j, sm in takes:
            first, last, complete = trim_to_matches(i, sm)
            if not complete or has_restart_after(stream, last):
                continue
            candidates.append((score, first, last))
        if not candidates:
            uncovered.append({"line": li, "sentence": sentence, "takesFound": len(takes)})
            continue
        best = max(c[0] for c in candidates)
        score, first, last = [c for c in candidates if c[0] >= best - args.tie][-1]
        words = stream[first:last]
        clip = clips[words[0]["clip"]]
        ranges = split_ranges(words, set(sent_toks), args.max_gap, args.pad)
        lo = clip.get("inPoint", 0.0)
        hi = clip.get("outPoint", float("inf"))
        ranges = [[max(a, lo), min(b, hi)] for a, b in ranges]
        cuts.append({
            "line": li,
            "sentence": sentence,
            "clipId": clip.get("clipId"),
            "clipName": clip.get("name", clip.get("clipId")),
            "projectItemId": clip.get("projectItemId"),
            "mediaPath": clip.get("mediaPath"),
            "ranges": ranges,
            "heard": " ".join(w["tok"] for w in words),
            "score": round(score, 3),
            "takesFound": len(takes),
        })

    cuts = remove_overlaps(cuts)
    total = round(sum(b - a for c in cuts for a, b in c["ranges"]), 3)
    result = {"cuts": cuts, "uncovered": uncovered, "totalDuration": total,
              "params": vars(args), "sentences": len(sentences)}
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)

    print("| # | Clip | Score | Takes | Ranges (source s) | Heard |")
    print("|---|---|---|---|---|---|")
    for c in cuts:
        rng = ", ".join(f"{a:.2f}-{b:.2f}" for a, b in c["ranges"])
        print(f"| {c["line"]} | {c["clipName"]} | {c["score"]} | {c['takesFound']} | {rng} | {c['heard']} |")
    for u in uncovered:
        print(f"| {u["line"]} | - | - | {u['takesFound']} | NO GOOD TAKE | {u['sentence']} |")
    print(f"\nTotal: {total}s, {len(cuts)}/{len(sentences)} lines covered -> {args.out}")
    return 0 if not uncovered else 2


if __name__ == "__main__":
    sys.exit(main())
