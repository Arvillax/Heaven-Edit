"""Snap cut edges to real speech boundaries using audio energy.

Whisper word timestamps drift by 50-200 ms, so cutting on them clips syllables.
For each range this finds the true speech onset/offset near the edge and adds a
breathing margin without reaching into the neighbouring words.

Usage: python -I refine_edges.py --cuts cuts.json --out refined.json
       [--pre 0.15] [--post 0.22] [--gap 0.06]
cuts.json: [{"name": "C0339", "wav": "<16 kHz mono wav>", "in": 7.62, "out": 10.16}, ...]
Prints a table of old -> new edges with the silence found on each side.
"""
import argparse
import json
import wave

import numpy as np

HOP = 0.01  # analysis step (s)


def load_db(path):
    with wave.open(path, "rb") as w:
        sr = w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)
        if w.getnchannels() > 1:
            data = data.reshape(-1, w.getnchannels()).mean(axis=1)
    hop = int(sr * HOP)
    frames = len(data) // hop
    rms = np.sqrt(np.mean(data[: frames * hop].reshape(frames, hop) ** 2, axis=1) + 1e-9)
    db = 20 * np.log10(rms / 32768 + 1e-12)
    # Smooth over 30 ms so plosive gaps do not read as silence.
    db = np.convolve(db, np.ones(3) / 3, mode="same")
    floor, speech = np.percentile(db, 10), np.percentile(db, 90)
    return db, floor + 0.3 * (speech - floor)


def idx(t, db):
    return int(min(max(t / HOP, 0), len(db) - 1))


def refine_in(db, thr, t, pre, gap):
    i = idx(t + 0.15, db)
    while i < len(db) - 1 and db[i] < thr:  # timestamp landed in silence: find the speech
        i += 1
    while i > 0 and db[i] >= thr:  # walk back to the speech onset
        i -= 1
    onset = i * HOP
    j = i
    while j > 0 and db[j] < thr:  # walk back through the silence before it
        j -= 1
    prev_end = j * HOP if j > 0 else 0.0
    return max(prev_end + gap, onset - pre, 0.0), onset, onset - prev_end


def refine_out(db, thr, t, post, gap):
    i = idx(t - 0.15, db)
    while i > 0 and db[i] < thr:  # timestamp landed in silence: find the speech
        i -= 1
    while i < len(db) - 1 and db[i] >= thr:  # walk forward to the speech offset
        i += 1
    offset = i * HOP
    j = i
    while j < len(db) - 1 and db[j] < thr:  # walk through the silence after it
        j += 1
    next_start = j * HOP
    return min(next_start - gap, offset + post), offset, next_start - offset


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cuts", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--pre", type=float, default=0.15, help="margin before speech onset")
    ap.add_argument("--post", type=float, default=0.22, help="margin after speech offset")
    ap.add_argument("--gap", type=float, default=0.06, help="min distance from neighbouring speech")
    args = ap.parse_args()

    cuts = json.load(open(args.cuts, encoding="utf-8"))
    cache = {}
    print("| Clip | in old -> new (onset, silence before) | out old -> new (offset, silence after) |")
    print("|---|---|---|")
    for c in cuts:
        if c["wav"] not in cache:
            cache[c["wav"]] = load_db(c["wav"])
        db, thr = cache[c["wav"]]
        new_in, onset, sil_b = refine_in(db, thr, c["in"], args.pre, args.gap)
        new_out, offset, sil_a = refine_out(db, thr, c["out"], args.post, args.gap)
        c["in_refined"], c["out_refined"] = round(new_in, 3), round(new_out, 3)
        print(
            f"| {c['name']} | {c['in']:.2f} -> {new_in:.2f} ({onset:.2f}, {sil_b:.2f}s) "
            f"| {c['out']:.2f} -> {new_out:.2f} ({offset:.2f}, {sil_a:.2f}s) |"
        )
    json.dump(cuts, open(args.out, "w", encoding="utf-8"), indent=1)
    print(f"-> {args.out}")


if __name__ == "__main__":
    main()
