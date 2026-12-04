"""Add real silence intervals (ffmpeg silencedetect) to a transcript JSON.

Usage:
    python -I silences.py <media> <transcript.json> [--db -35] [--min 0.3]

Whisper often stretches a word over the pause next to it (e.g. "no" 12.0-17.5 s),
so word gaps alone miss silences. match_script.py trims words with these
intervals before splitting ranges.
"""
import argparse
import json
import re
import subprocess


def detect(media, db, min_dur):
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", media, "-vn",
           "-af", f"silencedetect=noise={db}dB:d={min_dur}", "-f", "null", "-"]
    err = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    out = []
    for i, s in enumerate(starts):
        e = ends[i] if i < len(ends) else None  # silence running to EOF
        out.append([round(max(0.0, s), 3), round(e, 3) if e is not None else None])
    return out


def noise_floor(media):
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", media, "-vn", "-af", "astats", "-f", "null", "-"]
    err = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    found = re.findall(r"Noise floor dB: (-?[\d.]+)", err)
    return round(float(found[-1]), 1) if found else -35.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("media")
    ap.add_argument("transcript")
    ap.add_argument("--db", default="auto", help="dBFS threshold, or 'auto' = noise floor + 4 dB")
    ap.add_argument("--min", type=float, default=0.3)
    args = ap.parse_args()

    with open(args.transcript, encoding="utf-8") as fh:
        data = json.load(fh)
    args.db = noise_floor(args.media) + 4 if args.db == "auto" else float(args.db)
    sil = detect(args.media, args.db, args.min)
    duration = data.get("duration")
    data["silences"] = [[s, e if e is not None else duration] for s, e in sil]
    data["silenceParams"] = {"db": args.db, "min": args.min}
    with open(args.transcript, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    print(f"[silences] {len(sil)} intervals -> {args.transcript}")


if __name__ == "__main__":
    main()
