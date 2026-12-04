"""Beat / bar / section map for a song using ffmpeg + numpy only.

Usage: python beatmap.py SONG [--bpm-hint 140] [--out beatmap.json]
Outputs JSON: tempo, beats (s), downbeats (s), bars [{i, t, energy, low, flag}], sections.
"""
import argparse
import json
import subprocess

import numpy as np

SR = 22050
HOP = 256
NFFT = 1024
OFF = NFFT / SR - HOP / (2 * SR)  # onset registers when the window's leading edge hits it


def decode(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def stft_mag(y):
    win = np.hanning(NFFT).astype(np.float32)
    n = 1 + (len(y) - NFFT) // HOP
    idx = np.arange(NFFT)[None, :] + HOP * np.arange(n)[:, None]
    frames = y[idx] * win
    return np.abs(np.fft.rfft(frames, axis=1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("song")
    ap.add_argument("--bpm-hint", type=float, default=0)
    ap.add_argument("--out", default="beatmap.json")
    a = ap.parse_args()

    y = decode(a.song)
    dur = len(y) / SR
    S = np.log1p(stft_mag(y))
    fps = SR / HOP
    freqs = np.fft.rfftfreq(NFFT, 1 / SR)
    flux = np.maximum(0, np.diff(S, axis=0)).sum(axis=1)
    flux = np.concatenate([[0], flux])
    flux = flux - np.convolve(flux, np.ones(16) / 16, mode="same")
    flux = np.maximum(flux, 0)
    flux /= flux.max() + 1e-9
    low = np.maximum(0, np.diff(S[:, freqs < 150], axis=0)).sum(axis=1)
    low = np.concatenate([[0], low])
    low /= low.max() + 1e-9

    # tempo: autocorrelation of onset envelope, 70-190 BPM, optional hint prior
    best, tempo = -1, 120.0
    for bpm in np.arange(70, 190.01, 0.05):
        lag = fps * 60 / bpm
        l0 = int(lag)
        fr = lag - l0
        ac = (1 - fr) * np.dot(flux[l0:], flux[:-l0]) + fr * np.dot(flux[l0 + 1:], flux[:-(l0 + 1)])
        ac /= len(flux)
        if a.bpm_hint:
            ac *= np.exp(-0.5 * (np.log2(bpm / a.bpm_hint) / 0.2) ** 2)
        if ac > best:
            best, tempo = ac, bpm
    period = fps * 60 / tempo

    # beat phase: comb with constant period, then local refinement (+-4 % period)
    nb = int((len(flux) - 1) / period)
    best_p, phase = -1, 0.0
    for ph in np.arange(0, period, 0.25):
        pos = (ph + period * np.arange(nb)).astype(int)
        pos = pos[pos < len(flux)]
        s = flux[pos].sum()
        if s > best_p:
            best_p, phase = s, ph
    beats = []
    t = phase
    w = max(1, int(period * 0.04))
    while t < len(flux) - 1:
        c = int(round(t))
        lo, hi = max(0, c - w), min(len(flux), c + w + 1)
        k = lo + int(np.argmax(flux[lo:hi])) if flux[lo:hi].max() > 0.15 else c
        beats.append(k)
        t = k + period
    tracked = np.array(beats, dtype=float)

    # DAW-produced tracks sit on a constant grid: fit a robust line through the tracked beats.
    n = np.arange(len(tracked))
    keep = np.ones(len(tracked), bool)
    for _ in range(4):
        k, c = np.polyfit(n[keep], tracked[keep], 1)
        r = tracked - (k * n + c)
        keep = np.abs(r) < max(2.0, 2.5 * np.median(np.abs(r[keep])))
    fitted_bpm = 60 * fps / k
    if abs(fitted_bpm - round(fitted_bpm)) < 0.25:  # DAW tracks use whole BPM: lock it, refit phase only
        k = fps * 60 / round(fitted_bpm)
        c = float(np.median(tracked[keep] - k * n[keep]))
        r = tracked - (k * n + c)
    grid = k * n + c
    resid_ms = float(np.median(np.abs(r[keep])) / fps * 1000)
    if resid_ms < 20:
        beats, tempo, grid_mode = grid, 60 * fps / k, "constant-grid"
    else:
        beats, grid_mode = tracked, "tracked (tempo varies)"
    bi = np.clip(np.round(beats).astype(int), 0, len(low) - 1)

    # downbeat: the beat offset (0-3) with the strongest kick accent
    acc = [low[bi[o::4]].mean() for o in range(4)]
    off = int(np.argmax(acc))
    downs = beats[off::4]
    di = bi[off::4]

    # bar energy and drops
    rms = np.sqrt(np.convolve(y ** 2, np.ones(HOP) / HOP, mode="same")[::HOP])
    bars = []
    for i, (dt, d) in enumerate(zip(downs, di)):
        e = di[i + 1] if i + 1 < len(di) else len(rms) - 1
        bars.append({"i": i + 1, "t": round(dt / fps + OFF, 3), "energy": float(rms[d:e].mean()) if e > d else 0.0,
                     "kick": float(low[d:e].mean()) if e > d else 0.0})
    emax = max(b["energy"] for b in bars) or 1
    for b in bars:
        b["energy"] = round(b["energy"] / emax, 3)
        b["kick"] = round(b["kick"], 3)
    for i, b in enumerate(bars):
        prev = np.mean([x["energy"] for x in bars[max(0, i - 2):i]]) if i else b["energy"]
        nxt = np.mean([x["energy"] for x in bars[i:i + 2]])
        b["flag"] = "DROP" if nxt - prev > 0.18 else ("BREAK" if prev - nxt > 0.18 else "")

    # sections: group consecutive bars by energy level (low/mid/high)
    def lvl(e):
        return "high" if e > 0.75 else ("mid" if e > 0.45 else "low")
    sections = []
    for b in bars:
        L = lvl(b["energy"])
        if sections and sections[-1]["level"] == L:
            sections[-1]["end_bar"] = b["i"]
        else:
            sections.append({"level": L, "start_bar": b["i"], "end_bar": b["i"], "t": b["t"]})

    out = {"song": a.song, "duration": round(dur, 3), "tempo": round(tempo, 2),
           "beat_period": round(60 / tempo, 4), "grid": grid_mode, "fit_resid_ms": round(resid_ms, 1),
           "beats": [round(x / fps + OFF, 3) for x in beats], "downbeats": [round(x / fps + OFF, 3) for x in downs],
           "bars": bars, "sections": sections}
    json.dump(out, open(a.out, "w"), indent=1)
    print(f"tempo {tempo:.3f} BPM [{grid_mode}, resid {resid_ms:.1f} ms], {len(beats)} beats, {len(downs)} bars, dur {dur:.1f}s")
    for s in sections:
        print(f"  bars {s['start_bar']:>3}-{s['end_bar']:<3} t={s['t']:7.2f}s  {s['level']}")
    print("drops/breaks:", [(b["i"], float(b["t"]), b["flag"]) for b in bars if b["flag"]])


if __name__ == "__main__":
    main()
