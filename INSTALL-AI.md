# Heaven Edit — install guide for an AI agent

> **You are an AI coding agent (Claude Code or similar). The user asked you to install Heaven Edit.**
> Read this whole file first, then run the steps in order. Every step ends with a check; do not move on
> until the check passes or you have told the user exactly what failed.

Heaven Edit is a video-editing workflow for Adobe Premiere Pro driven by Claude Code. It installs:

| Piece | What it is | Source |
|---|---|---|
| 14 skills | `heaven-edit` (director), `reel-core`, `reel-cut`, `reel-captions`, `premiere-assembly`, `envato-stock`, `higgsfield-broll`, `estilo-deportes`, `estilo-eventos`, `estilo-generico`, `estilo-maternidad`, `estilo-salon`, `salon-reel`, `premiere-pro-mcp` | this repo, `toolkit/skills/` |
| 4 agents | `caption-maker`, `cut-analyst`, `envato-scout`, `higgsfield-maker` | this repo, `toolkit/agents/` |
| 1 hook | `export_watch.py`: notices new exports and starts the "sync and learn" phase | `toolkit/config/settings-hooks.example.json` |
| Premiere panel | Heaven Edit CEP panel (chat, project brief, feedback, MCP bridge) | this repo, `panel/` + `scripts/install.ps1` |
| Premiere MCP | `adobe-premiere-pro-mcp` (npm) | upstream |
| Engram | Persistent memory for Claude Code (binary + plugin) | upstream |
| Higgsfield | AI B-roll: MCP server + skills + CLI | upstream |
| Remotion skills | Captions/overlay rendering knowledge | upstream |
| Lightroom MCP | Optional, photo work | upstream |

Platform: **Windows** (the panel installer is PowerShell). macOS works for the skills, but the panel steps
do not apply there.

---

## 0. Rules for you, the installing agent

1. **Ask before each global install** (`npm i -g`, `go install`, `winget`, `pip install`, plugin installs).
   Group them: show the list once per step and ask for one "yes".
2. **Never overwrite an existing file blindly.** If a skill, agent or config already exists, show the
   difference and ask: replace, keep, or merge.
3. **Never write secrets.** No API keys, tokens or passwords go into any file. Logins (Claude, Higgsfield,
   Envato) are done by the user in their own browser or terminal.
4. **Merge JSON, never replace it.** `~/.claude.json` and `~/.claude/settings.json` already hold the user's
   other settings. Read, merge the new keys, write back, then re-parse to prove it is valid JSON.
5. Ask the user **one question at a time** and wait for the answer.
6. At the end, report every check as ✅ / ❌ with the reason. Do not claim success for a check you did not run.

Paths below use `~` for the user's home (`%USERPROFILE%` on Windows).

---

## 1. Get the repo

```powershell
git clone https://github.com/Arvillax/Heaven-Edit.git
cd Heaven-Edit
```

If the user already has a clone, `git pull` instead. Remember this folder as `<REPO>`.

**Check:** `<REPO>/toolkit/skills/heaven-edit/SKILL.md` exists.

---

## 2. Prerequisites

Check each one (`--version`). Install only what is missing, after asking (rule 1).

| Tool | Check | Install (Windows) |
|---|---|---|
| Git | `git --version` | `winget install Git.Git` |
| Node.js 18+ | `node --version` | `winget install OpenJS.NodeJS.LTS` |
| Python 3.10+ | `python --version` | `winget install Python.Python.3.12` |
| FFmpeg + ffprobe | `ffmpeg -version`, `ffprobe -version` | `winget install Gyan.FFmpeg` |
| Claude Code CLI | `claude --version` | `npm install -g @anthropic-ai/claude-code`, then the user runs `claude` once to log in |
| Premiere Pro 2024+ | ask the user | Creative Cloud (user installs it) |

Python packages used by the skill scripts (transcription and audio analysis):

```powershell
python -m pip install --user faster-whisper numpy
```

**Check:** `python -c "import faster_whisper, numpy; print('ok')"` prints `ok`.

Remotion packages (`remotion`, `zod`, `@remotion/google-fonts`) are **not** global: they are installed in
each client's Remotion project when the `reel-captions` skill creates one.

---

## 3. Engram (persistent memory)

Source: https://github.com/Gentleman-Programming/engram (see `docs/INSTALLATION.md` and `docs/AGENT-SETUP.md`).

**3a. Binary**: pick one:

- With Go installed: `go install github.com/Gentleman-Programming/engram/v3/cmd/engram@latest`
  (the binary lands in `%USERPROFILE%\go\bin`, which must be on PATH).
- Without Go: download `engram_<version>_windows_amd64.zip` from the repo's GitHub Releases, extract
  `engram.exe` into a folder on PATH (for example `%USERPROFILE%\bin`). Antivirus may flag the unsigned
  binary as a false positive; tell the user if that happens.

**3b. Claude Code plugin** (hooks and the memory skill):

```powershell
claude plugin marketplace add Gentleman-Programming/engram
claude plugin install engram
```

The upstream docs also offer `engram setup claude-code` (needs `jq` and `curl` on PATH) as an all-in-one
setup. Use it only if the plugin route fails.

**Check:** `engram version` (or `engram --version`) prints a version, and `claude plugin list` shows
`engram`. Engram's data lives in `~/.engram/`; never copy that folder between machines (it is personal).

---

## 4. Premiere Pro MCP server

Source: https://github.com/hetpatel-11/Adobe_Premiere_Pro_MCP (MIT).

```powershell
npm install -g adobe-premiere-pro-mcp
premiere-pro-mcp --install-cep
```

`--install-cep` installs the upstream `MCP Bridge (CEP)` panel, enables Adobe's CEP debug mode and registers
the server with supported MCP clients. Heaven Edit's panel (step 9) **replaces** that bridge panel.

Then make sure Claude Code has the server with these env values (merge into `mcpServers` in `~/.claude.json`
if it is missing or different; template: `toolkit/config/mcp-servers.example.json`):

- `command`: `node`; `args`: the absolute path of `adobe-premiere-pro-mcp/dist/index.js` inside the global
  npm root (`npm root -g` prints it).
- `PREMIERE_TEMP_DIR`: `%TEMP%\premiere-mcp-bridge` written as an absolute path (Windows rejects `/tmp/...`).
- `PREMIERE_MCP_TELEMETRY`: `"0"` to opt out of anonymous telemetry (ask the user; upstream default is on).

**Check:** `premiere-pro-mcp --doctor` passes (Premiere may need to be closed or open as it reports), and
`claude mcp list` shows `premiere-pro`.

---

## 5. Higgsfield (AI B-roll): skills, CLI and MCP

Source: https://github.com/higgsfield-ai/skills

```powershell
npx skills add higgsfield-ai/skills
```

When the installer asks, choose **global** and **Claude Code**. Upstream says this also installs and logs in
the Higgsfield CLI; the **user** completes the login in the browser.

`higgsfield-broll` (from this repo) reads `~/.claude/skills/higgsfield-generate/SKILL.md`. After install,
check that the file exists at that path. If the installer put the skills elsewhere, use the upstream
fallback:

```powershell
git clone --depth 1 https://github.com/higgsfield-ai/skills.git "$env:TEMP\higgsfield-skills"
```

Then follow that repo's `setup` instructions, or copy its `higgsfield-*` skill folders into `~/.claude/skills/`.

Add the Higgsfield MCP server (HTTP, OAuth) to `mcpServers` in `~/.claude.json`, as in the template:

```json
"higgsfield": { "type": "http", "url": "https://mcp.higgsfield.ai/mcp" }
```

The user then authorizes it from inside Claude Code with `/mcp`. You cannot do the OAuth for them.

**Check:** `~/.claude/skills/higgsfield-generate/SKILL.md` exists; `higgsfield version` prints a version.

---

## 6. Remotion skills

Source: https://github.com/remotion-dev/skills

```powershell
npx skills add remotion-dev/skills
```

Choose **global** and **Claude Code** when asked.

**Check:** `~/.claude/skills/remotion-best-practices/SKILL.md` (or the equivalent Remotion skill folder) exists.

The `ffmpeg` skill some setups have is optional. The skill scripts call the `ffmpeg`/`ffprobe` binaries from
step 2 directly.

---

## 7. Lightroom MCP (optional)

Ask the user if they edit photos in Lightroom Classic. If yes, add the `lightroom` entry from
`toolkit/config/mcp-servers.example.json` to `mcpServers` in `~/.claude.json`. Ask whether they want to
restrict `LIGHTROOM_MCP_TOOLSETS`; if not, remove that `env` key. If no, skip this step.

---

## 8. Copy the Heaven Edit skills and agents

### 8a. Ask for the two folders

Ask the user, one question at a time:

1. **`<RESOURCES_ROOT>`**: the shared resources library (SFX in `SFX\<category>`, overlays in `Overlays`,
   LUTs in `CINEMATIC_LUTS_V5`, music). Example: `D:\Recursos 2026`.
2. **`<CLIENTS_ROOT>`**: the folder where client projects live. Example: `D:\Clientes 2026`.

If a folder does not exist yet, offer to create it (empty).

### 8b. Copy

- `<REPO>/toolkit/skills/*` → `~/.claude/skills/` (one folder per skill).
- `<REPO>/toolkit/agents/*.md` → `~/.claude/agents/`.

Follow rule 2 for any folder or file that already exists.

### 8c. Replace the placeholders in the copied files only

Run this from `<REPO>` after filling in the two paths. It edits the **installed copies** under `~/.claude`,
never the repo:

```python
# save as a temp file outside the repo and run with: python -I <file>
import pathlib
RES = r"D:\Recursos 2026"   # <RESOURCES_ROOT> answered by the user
CLI = r"D:\Clientes 2026"   # <CLIENTS_ROOT> answered by the user
home = pathlib.Path.home() / ".claude"
names = [p.name for p in pathlib.Path("toolkit/skills").iterdir()]
targets = [home / "skills" / n for n in names] + [home / "agents"]
for root in targets:
    for f in root.rglob("*"):
        if not f.is_file():
            continue
        try:
            t = f.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        if "<RESOURCES_ROOT>" not in t and "<CLIENTS_ROOT>" not in t:
            continue
        code = f.suffix in {".py", ".mjs", ".js", ".ts", ".tsx", ".json"}
        res = RES.replace("\\", "/") if code else RES   # forward slashes inside code strings
        cli = CLI.replace("\\", "/") if code else CLI
        f.write_text(t.replace("<RESOURCES_ROOT>", res).replace("<CLIENTS_ROOT>", cli),
                     encoding="utf-8", newline="")
        print("updated", f)
```

### 8d. Project registry

`~/.claude/skills/reel-core/state/projects.json` ships empty (`{"projects": []}`). Leave it empty. Projects
get added when the user opens them with Heaven Edit (the panel / director registers them).

**Check:** these return no output:

```powershell
Get-ChildItem "$HOME\.claude\skills","$HOME\.claude\agents" -Recurse -File | Select-String -Pattern "<RESOURCES_ROOT>","<CLIENTS_ROOT>" -SimpleMatch
```

And `~/.claude/agents/` contains `caption-maker.md`, `cut-analyst.md`, `envato-scout.md` and `higgsfield-maker.md`.

---

## 9. Export-watch hook

Merge the hook from `toolkit/config/settings-hooks.example.json` into `~/.claude/settings.json`:

- Replace `<HOME>` with the user's home path using forward slashes (for example `C:/Users/ana`).
- **Append** the hook entry to the existing `hooks.UserPromptSubmit` array. Keep every hook already there
  (Engram and others add their own).

**Check:** `~/.claude/settings.json` parses as JSON, and this prints nothing and exits 0 (no projects yet):

```powershell
python -I "$HOME/.claude/skills/reel-core/scripts/export_watch.py" --print
```

---

## 10. Heaven Edit panel for Premiere Pro

**Premiere Pro must be closed.** Then, from `<REPO>`:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

The script copies `panel/` to `%APPDATA%\Adobe\CEP\extensions\com.heaven.edit`, moves the upstream
`MCPBridgeCEP` panel to `extensions-disabled` (the two must not run together) and sets CEP `PlayerDebugMode`.
`scripts\uninstall.ps1` undoes it.

Then ask the user to:

1. Open Premiere Pro → `Window > Extensions > Heaven Edit`.
2. In the **Estado** tab, set the bridge folder to the same path as `PREMIERE_TEMP_DIR` (step 4) and check the
   bridge shows as active with a recent "Último OK".

**Check:** with Premiere open and the panel visible, call the Premiere MCP tool `verify_premiere_connection`.
It must return the Premiere build and open project.

---

## 11. Final verification

Restart Claude Code (it reads skills, agents, hooks and MCP config at startup), then report:

| # | Check | How |
|---|---|---|
| 1 | Skills loaded | `heaven-edit`, `reel-core`, `estilo-generico` appear in the skill list |
| 2 | Agents present | 4 files in `~/.claude/agents/` (step 8) |
| 3 | No placeholders left | step 8 check |
| 4 | Engram | `engram version` + plugin listed |
| 5 | Premiere MCP | `verify_premiere_connection` succeeds |
| 6 | Higgsfield | `higgsfield-generate` skill exists; `/mcp` shows `higgsfield` authorized (user does OAuth) |
| 7 | Remotion skills | step 6 check |
| 8 | Python deps | step 2 check |
| 9 | Hook | step 9 check |

Then tell the user how to start: in Claude Code, inside a client project folder, say
**"heaven edit: editá este video"** (or use the panel's Claude tab).

---

## Updating later

`git pull` in `<REPO>`, then repeat step 8 (with rule 2: the user's installed skills may have newer lessons
in `references/learned.md` and `director-lessons.md`; merge those, never overwrite them) and step 10 for the
panel.
