"""Transcribe a media file with faster-whisper and write word-level JSON.

Usage:
    python -I transcribe.py <media> --out <transcript.json>
        [--model large-v3] [--language es] [--device auto]

Times in the output are SOURCE times (seconds from the start of the media file).
"""
import argparse
import json
import sys


def load_model(name, device):
    from faster_whisper import WhisperModel

    attempts = []
    if device in ("auto", "cuda"):
        attempts.append(("cuda", "float16"))
    if device in ("auto", "cpu"):
        attempts.append(("cpu", "int8"))
    last_error = None
    for dev, compute in attempts:
        try:
            return WhisperModel(name, device=dev, compute_type=compute), dev
        except Exception as exc:  # CUDA libs missing, out of VRAM, etc.
            last_error = exc
            print(f"[transcribe] {dev}/{compute} failed: {exc}", file=sys.stderr)
    raise SystemExit(f"Could not load model {name}: {last_error}")


def run(model, args):
    segments, info = model.transcribe(
        args.media,
        language=None if args.language == "auto" else args.language,
        word_timestamps=True,
        vad_filter=False,  # keep every take, including failed ones
        condition_on_previous_text=False,  # avoids hallucinated "clean" repeats
        beam_size=5,
    )
    return list(segments), info  # segments are lazy: force decoding here


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("media")
    parser.add_argument("--out", required=True)
    parser.add_argument("--model", default="large-v3")
    parser.add_argument("--language", default="es", help="'auto' to detect")
    parser.add_argument("--device", default="auto", choices=["auto", "cuda", "cpu"])
    args = parser.parse_args()

    model, device = load_model(args.model, args.device)
    try:
        segs_raw, info = run(model, args)
    except RuntimeError as exc:
        # CUDA can load but fail at encode time (e.g. missing cublas64_12.dll)
        if device != "cuda" or args.device == "cuda":
            raise
        print(f"[transcribe] cuda failed at runtime ({exc}); retrying on cpu", file=sys.stderr)
        model, device = load_model(args.model, "cpu")
        segs_raw, info = run(model, args)

    words, segs = [], []
    for seg in segs_raw:
        segs.append({"start": round(seg.start, 3), "end": round(seg.end, 3), "text": seg.text.strip()})
        for w in seg.words or []:
            token = w.word.strip()
            if token:
                words.append({
                    "w": token,
                    "start": round(w.start, 3),
                    "end": round(w.end, 3),
                    "p": round(w.probability, 3),
                })

    result = {
        "media": args.media,
        "model": args.model,
        "device": device,
        "language": info.language,
        "duration": round(info.duration, 3),
        "segments": segs,
        "words": words,
    }
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)
    print(f"[transcribe] {len(words)} words, {len(segs)} segments -> {args.out}")


if __name__ == "__main__":
    main()
