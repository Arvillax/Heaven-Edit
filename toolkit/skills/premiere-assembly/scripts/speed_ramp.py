"""Render a speed-ramped copy of a clip with ffmpeg (Premiere MCP has no time remapping).

Usage:
  python -I speed_ramp.py IN OUT --keys "0:1,0.8:1,1.0:4,1.8:4,2.0:1,2.6:1" [--fps 23.976] [--slice 0.08] [--smooth] [--interp]

--keys   source-time keypoints "t:speed" (seconds into IN : speed multiplier); speed is
         interpolated between keypoints (linear, or smoothstep with --smooth). Range = first..last t.
--slice  source slice length for the interpolation (smaller = smoother ramp, more filters).
--fps    output frame rate (match the sequence, default 23.976).
--interp motion-interpolate slow parts (minterpolate; slow but smoother below 1x).
--prores ProRes 422 HQ 10-bit (.mov) instead of H.264 8-bit: use it for LOG footage (S-Log3, V-Log)
         so the LUT/grade keeps its latitude and does not band.
Output: video only, H.264 CRF 12 (yuv420p) or ProRes 422 HQ, same resolution. Prints the output duration.
Tip: slow-mo (< 1x) looks best on 50/60 fps stock; ramps up (> 2x) read as energy on transitions.
"""
import argparse
import subprocess
import sys


def parse_keys(text):
    keys = []
    for part in text.split(","):
        t, s = part.split(":")
        keys.append((float(t), float(s)))
    keys.sort()
    if len(keys) < 2 or any(s <= 0 for _, s in keys):
        sys.exit("need >= 2 keys with speed > 0")
    return keys


def speed_at(keys, t, smooth):
    for (t0, s0), (t1, s1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            u = 0.0 if t1 == t0 else (t - t0) / (t1 - t0)
            if smooth:
                u = u * u * (3 - 2 * u)
            return s0 + (s1 - s0) * u
    return keys[-1][1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp")
    ap.add_argument("out")
    ap.add_argument("--keys", required=True)
    ap.add_argument("--fps", type=float, default=24000 / 1001)
    ap.add_argument("--slice", type=float, default=0.08)
    ap.add_argument("--smooth", action="store_true")
    ap.add_argument("--interp", action="store_true")
    ap.add_argument("--prores", action="store_true")
    args = ap.parse_args()

    keys = parse_keys(args.keys)
    # A slice shorter than a source frame holds no frames and silently yields an EMPTY file:
    # clamp to >= 2 source frames.
    rate = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                           "stream=r_frame_rate", "-of", "csv=p=0", args.inp],
                          capture_output=True, text=True).stdout.strip()
    num, _, den = rate.partition("/")
    src_fps = float(num) / float(den or 1) if num else 0
    if src_fps and args.slice < 2 / src_fps:
        args.slice = 2 / src_fps
    start, end = keys[0][0], keys[-1][0]
    parts, labels, t, i, total = [], [], start, 0, 0.0
    while t < end - 1e-6:
        b = min(end, t + args.slice)
        sp = speed_at(keys, (t + b) / 2, args.smooth)
        parts.append(f"[0:v]trim=start={t:.4f}:end={b:.4f},setpts=(PTS-STARTPTS)/{sp:.4f}[s{i}]")
        labels.append(f"[s{i}]")
        total += (b - t) / sp
        t, i = b, i + 1
    tail = f"minterpolate=fps={args.fps:.4f}:mi_mode=mci" if args.interp else f"fps={args.fps:.4f}"
    graph = ";".join(parts) + f";{''.join(labels)}concat=n={len(labels)}:v=1:a=0,{tail},format={'yuv422p10le' if args.prores else 'yuv420p'}[v]"
    codec = (["-c:v", "prores_ks", "-profile:v", "3", "-vendor", "apl0"] if args.prores
             else ["-c:v", "libx264", "-crf", "12", "-preset", "medium"])
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", args.inp, "-filter_complex", graph, "-map", "[v]",
           "-an", *codec, args.out]
    subprocess.run(cmd, check=True)
    frames = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0",
                             "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", args.out],
                            capture_output=True, text=True).stdout.strip()
    if not frames.isdigit() or int(frames) == 0:
        sys.exit(f"empty output: {args.out}")
    print(f"{len(labels)} slices, source {end - start:.2f}s -> output ~{total:.2f}s, {frames} frames -> {args.out}")


if __name__ == "__main__":
    main()
