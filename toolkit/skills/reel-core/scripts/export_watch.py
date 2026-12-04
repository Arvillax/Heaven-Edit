"""UserPromptSubmit hook: notice new video exports in registered Heaven Edit projects.

Reads ~/.claude/skills/reel-core/state/projects.json -> {"projects": ["<CLIENTS_ROOT>/<client>", ...]}.
Each project keeps <root>/.heaven-edit/state.json -> {"renderDir": "render", "lastExportSeen": <epoch s>}.
If a finished .mp4/.mov in renderDir is newer than lastExportSeen, it prints hook JSON that asks
Claude to run the Heaven Edit "Sync and learn" phase. Never touches Premiere; silent on any error.

Manual test: python -I export_watch.py --print   (prints the notice text instead of hook JSON)
"""
import json
import os
import sys
import time

SKILL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGISTRY = os.path.join(SKILL_DIR, "state", "projects.json")
VIDEO_EXT = (".mp4", ".mov")
SETTLE_S = 15  # ignore files still being written by Media Encoder


def new_exports(root):
    state_path = os.path.join(root, ".heaven-edit", "state.json")
    with open(state_path, encoding="utf-8") as fh:
        state = json.load(fh)
    render = os.path.join(root, state.get("renderDir", "render"))
    seen = float(state.get("lastExportSeen", 0))
    now = time.time()
    found = []
    for entry in os.scandir(render):
        if not entry.is_file() or not entry.name.lower().endswith(VIDEO_EXT):
            continue
        mtime = entry.stat().st_mtime
        if seen < mtime < now - SETTLE_S:
            found.append((mtime, entry.name))
    return [name for _, name in sorted(found)]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        with open(REGISTRY, encoding="utf-8") as fh:
            roots = json.load(fh).get("projects", [])
    except Exception:
        return
    lines = []
    for root in roots:
        try:
            files = new_exports(root)
        except Exception:
            continue
        if files:
            lines.append(f"{root}: {', '.join(files)}")
    if not lines:
        return
    text = (
        "heaven-edit: new export(s) detected since the last sync -> "
        + " | ".join(lines)
        + ". Before answering, run the heaven-edit Sync and learn phase (reel-core/references/learning.md) "
        "for the exported sequence(s), then update lastExportSeen in .heaven-edit/state.json."
    )
    if "--print" in sys.argv:
        print(text)
        return
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "UserPromptSubmit", "additionalContext": text}}))


if __name__ == "__main__":
    main()
