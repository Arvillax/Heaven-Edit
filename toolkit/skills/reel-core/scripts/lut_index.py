"""Catalog the LUT pack so LUTs found in Lumetri stacks can be recognized by name.

Usage:
  python -I lut_index.py [--root "<RESOURCES_ROOT>/CINEMATIC_LUTS_V5"] [--find TEXT ...] [--summary]
--find   prints matching LUTs (case-insensitive substring on file name or folder), one per line.
--summary prints counts per top-level pack and per kind.
Kinds: "conversion" (log -> Rec.709, utility, color conversions), "creative" (looks), "monitoring".
Tags: camera/log profile guessed from the path (S-Log3, HLG, D-Log, BMDFilm, LogC, Cine-D, V-Log, Canon Log).
"""
import argparse
import collections
import os
import re

DEFAULT_ROOT = "<RESOURCES_ROOT>/CINEMATIC_LUTS_V5"
LUT_EXT = (".cube", ".3dl")
TAGS = {
    "S-Log3": r"s-?log ?3|slog3",
    "HLG": r"hlg",
    "D-Log": r"d-?log",
    "BMDFilm": r"bmdfilm|blackmagic",
    "LogC": r"logc|alexa",
    "Cine-D": r"cine-?d",
    "V-Log": r"v-?log",
    "Canon Log": r"canon|c-?log",
}


def classify(rel):
    low = rel.lower()
    if "monitoring" in low:
        kind = "monitoring"
    elif re.search(r"to rec\.?709|utility|conversion|correction", low):
        kind = "conversion"
    else:
        kind = "creative"
    tags = [t for t, rx in TAGS.items() if re.search(rx, low)]
    return kind, tags


def index(root):
    for dirpath, _, files in os.walk(root):
        for name in files:
            if name.lower().endswith(LUT_EXT):
                full = os.path.join(dirpath, name)
                rel = os.path.relpath(full, root).replace("\\", "/")
                kind, tags = classify(rel)
                yield {"name": name, "pack": rel.split("/")[0], "kind": kind, "tags": tags, "path": full.replace("\\", "/")}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--find", nargs="*")
    ap.add_argument("--summary", action="store_true")
    args = ap.parse_args()
    luts = list(index(args.root))
    if args.find:
        for query in args.find:
            q = query.lower()
            hits = [l for l in luts if q in l["name"].lower() or q in l["path"].lower()]
            print(f"# {query}: {len(hits)}")
            for l in hits:
                print(f"{l['kind']:<10} {','.join(l['tags']) or '-':<14} {l['path']}")
    if args.summary or not args.find:
        print(f"{len(luts)} LUTs in {args.root}")
        for pack, n in collections.Counter(l["pack"] for l in luts).most_common():
            print(f"  {n:4d}  {pack}")
        for kind, n in collections.Counter(l["kind"] for l in luts).most_common():
            print(f"  kind {kind}: {n}")


if __name__ == "__main__":
    main()
