"""Diff two Premiere sequence snapshots: compact JSON written from MCP reads (preferred; see
parse_json) or FCP7 XML. Do NOT produce XML with `export_as_fcp_xml`: it opens a modal that hangs Premiere.

Usage: python -I seq_diff.py before.json after.json [--json out.json]

Reports, per track: clips added / removed / replaced / moved, in/out trims (frames + seconds),
enabled state, speed, filters added/removed, static and keyframed parameters
(scale, position/center, rotation, opacity, blend mode, audio level), new tracks, markers
(name + comment = instructions left by the user) and sequence duration.
Clips are matched by (track, source file, source in); then by (track, file, timeline start).
"""
import argparse
import json
import os
import sys
import urllib.parse
import xml.etree.ElementTree as ET

PARAMS = {  # parameterid (lowercase) -> label
    "scale": "scale", "center": "position", "rotation": "rotation", "opacity": "opacity",
    "level": "level", "blendmode": "blend", "speed": "speed", "anchor": "anchor",
}


def txt(el, path, default=None):
    node = el.find(path)
    return node.text.strip() if node is not None and node.text else default


def fps_of(seq):
    tb = float(txt(seq, "rate/timebase", "24"))
    ntsc = (txt(seq, "rate/ntsc", "FALSE") or "").upper() == "TRUE"
    return tb * 1000 / 1001 if ntsc else tb


def value_of(pnode):
    v = pnode.find("value")
    if v is None:
        return None
    if len(v):  # e.g. <value><horiz/><vert/></value>
        return tuple(round(float(c.text), 4) for c in v if c.text)
    try:
        return round(float(v.text), 4)
    except (TypeError, ValueError):
        return (v.text or "").strip()


def params_of(clip):
    out, filters = {}, []
    for eff in clip.iter("effect"):
        name = txt(eff, "name", "") or txt(eff, "effectid", "")
        eid = (txt(eff, "effectid", "") or "").lower()
        filters.append(name)
        for p in eff.findall("parameter"):
            pid = (txt(p, "parameterid", "") or txt(p, "name", "")).lower()
            label = PARAMS.get(pid)
            if not label:
                continue
            key = label if eid in ("basic", "opacity", "audiolevels", "timeremap", "") else f"{name}.{label}"
            kfs = [(int(float(txt(k, "when", "0"))), value_of(k)) for k in p.findall("keyframe")]
            out[key] = {"kf": kfs} if kfs else value_of(p)
    return out, sorted(set(filters))


def parse(path):
    root = ET.parse(path).getroot()
    seq = root.find(".//sequence")
    fps = fps_of(seq)
    files = {}
    for f in seq.iter("file"):
        fid = f.get("id")
        name = txt(f, "name") or (os.path.basename(urllib.parse.unquote(txt(f, "pathurl", ""))) if txt(f, "pathurl") else None)
        if fid and name:
            files[fid] = name
    tracks = {}
    for kind in ("video", "audio"):
        media = seq.find(f"media/{kind}")
        if media is None:
            continue
        for ti, tr in enumerate(media.findall("track"), 1):
            clips = []
            for c in tr.findall("clipitem"):
                f = c.find("file")
                fname = files.get(f.get("id")) if f is not None else None
                params, filters = params_of(c)
                rate = c.find("rate/timebase")
                clips.append({
                    "name": txt(c, "name", "?"), "file": fname or txt(c, "name", "?"),
                    "start": int(txt(c, "start", "-1")), "end": int(txt(c, "end", "-1")),
                    "in": int(txt(c, "in", "0")), "out": int(txt(c, "out", "0")),
                    "enabled": (txt(c, "enabled", "TRUE") or "TRUE").upper() == "TRUE",
                    "params": params, "filters": filters,
                })
            tracks[f"{'V' if kind == 'video' else 'A'}{ti}"] = clips
    markers = [{"in": int(txt(m, "in", "0")), "name": txt(m, "name", ""), "comment": txt(m, "comment", "")}
               for m in seq.findall("marker")]
    return {"name": txt(seq, "name", "?"), "fps": fps, "duration": int(txt(seq, "duration", "0")),
            "tracks": tracks, "markers": markers}


def parse_json(path):
    """Compact snapshot written by the agent from MCP reads (times in seconds).

    {"name", "fps", "duration", "markers": [{"in", "name", "comment"}],
     "tracks": {"V1": [{"file", "start", "end", "in", "out", "params": {"scale": 50 | {"kf": [[t, v], ...]}}}]}}
    """
    with open(path, encoding="utf-8") as fh:
        d = json.load(fh)
    fps = float(d.get("fps", 24000 / 1001))
    fr = lambda s: int(round(float(s) * fps))
    tracks = {}
    for t, clips in d["tracks"].items():
        tracks[t] = [{
            "name": c.get("name", c["file"]), "file": c["file"],
            "start": fr(c["start"]), "end": fr(c["end"]), "in": fr(c["in"]), "out": fr(c["out"]),
            "enabled": c.get("enabled", True), "filters": sorted(c.get("filters", [])),
            "params": {k: ({"kf": [(fr(a), b) for a, b in v["kf"]]} if isinstance(v, dict) else v)
                       for k, v in c.get("params", {}).items()},
        } for c in clips]
    markers = [{"in": fr(m["in"]), "name": m.get("name", ""), "comment": m.get("comment", "")} for m in d.get("markers", [])]
    return {"name": d.get("name", "?"), "fps": fps, "duration": fr(d.get("duration", 0)), "tracks": tracks, "markers": markers}


def load(path):
    return parse_json(path) if path.lower().endswith(".json") else parse(path)


def match(before, after):
    pairs, left, right = [], list(before), list(after)
    for keyf in (lambda c: (c["file"], c["in"]), lambda c: (c["file"], c["start"])):
        idx = {}
        for c in right:
            idx.setdefault(keyf(c), []).append(c)
        rest = []
        for c in left:
            cand = idx.get(keyf(c))
            if cand:
                m = cand.pop(0)
                right.remove(m)
                pairs.append((c, m))
            else:
                rest.append(c)
        left = rest
    return pairs, left, right


def diff(a, b):
    fps = b["fps"]
    sec = lambda fr: f"{fr / fps:.2f}s"
    changes = []
    add = lambda kind, track, text: changes.append({"type": kind, "track": track, "text": text})
    if a["duration"] != b["duration"]:
        add("sequence", "-", f"duration {sec(a['duration'])} -> {sec(b['duration'])}")
    for t in sorted(set(a["tracks"]) | set(b["tracks"])):
        if t not in a["tracks"]:
            add("track", t, f"new track with {len(b['tracks'][t])} clip(s)")
        ta, tb = a["tracks"].get(t, []), b["tracks"].get(t, [])
        pairs, removed, added = match(ta, tb)
        # removed + added overlapping on the same track = replaced
        for r in list(removed):
            over = [c for c in added if c["start"] < r["end"] and c["end"] > r["start"]]
            if over:
                n = over[0]
                add("replace", t, f"{sec(r['start'])}-{sec(r['end'])}: '{r['file']}' -> '{n['file']}' (src {sec(n['in'])}-{sec(n['out'])})")
                removed.remove(r)
                added.remove(n)
        for r in removed:
            add("remove", t, f"removed '{r['file']}' at {sec(r['start'])}-{sec(r['end'])}")
        for n in added:
            add("add", t, f"added '{n['file']}' at {sec(n['start'])}-{sec(n['end'])} (src {sec(n['in'])}-{sec(n['out'])})")
        for x, y in pairs:
            label = f"'{y['file']}' @{sec(y['start'])}"
            if x["start"] != y["start"] or x["end"] != y["end"]:
                add("move", t, f"{label}: timeline {sec(x['start'])}-{sec(x['end'])} -> {sec(y['start'])}-{sec(y['end'])}")
            if x["in"] != y["in"] or x["out"] != y["out"]:
                add("trim", t, f"{label}: source in {y['in'] - x['in']:+d}f, out {y['out'] - x['out']:+d}f "
                               f"({sec(x['in'])}-{sec(x['out'])} -> {sec(y['in'])}-{sec(y['out'])})")
            if x["enabled"] != y["enabled"]:
                add("enabled", t, f"{label}: enabled {x['enabled']} -> {y['enabled']}")
            fa, fb = set(x["filters"]), set(y["filters"])
            for f in sorted(fb - fa):
                add("filter+", t, f"{label}: added effect '{f}'")
            for f in sorted(fa - fb):
                add("filter-", t, f"{label}: removed effect '{f}'")
            for k in sorted(set(x["params"]) | set(y["params"])):
                va, vb = x["params"].get(k), y["params"].get(k)
                if va != vb:
                    add("param", t, f"{label}: {k} {va} -> {vb}")
    ma = {(m["in"], m["name"], m["comment"]) for m in a["markers"]}
    for m in b["markers"]:
        if (m["in"], m["name"], m["comment"]) not in ma:
            add("marker+", "-", f"marker at {sec(m['in'])}: {m['name'] or ''} {m['comment'] or ''}".strip())
    mb = {(m["in"], m["name"], m["comment"]) for m in b["markers"]}
    for m in a["markers"]:
        if (m["in"], m["name"], m["comment"]) not in mb:
            add("marker-", "-", f"marker removed at {sec(m['in'])}: {m['name'] or ''} {m['comment'] or ''}".strip())
    return changes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("before")
    ap.add_argument("after")
    ap.add_argument("--json")
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    a, b = load(args.before), load(args.after)
    changes = diff(a, b)
    print(f"# {a['name']} -> {b['name']}: {len(changes)} change(s)")
    for c in changes:
        print(f"- [{c['type']}] {c['track']}: {c['text']}")
    if args.json:
        with open(args.json, "w", encoding="utf-8") as fh:
            json.dump({"before": args.before, "after": args.after, "changes": changes}, fh, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
