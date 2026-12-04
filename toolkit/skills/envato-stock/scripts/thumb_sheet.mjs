// Download Envato thumbnails and build a numbered contact sheet.
// Usage: node thumb_sheet.mjs <list.txt> <out.png> [columns=10]
// list.txt: one "<slug-ID> <thumbnail URL>" per line (output of the extractor in references/envato.md).
// Prints "<number> <slug-ID>" so picks can be mapped back to item pages. Needs ffmpeg on PATH.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const [listPath, outPath, colsArg] = process.argv.slice(2);
if (!listPath || !outPath) {
  console.error("Usage: node thumb_sheet.mjs <list.txt> <out.png> [columns]");
  process.exit(1);
}
const cols = Number(colsArg ?? 10);
const W = 180;
const H = 320;
const FONT = "C\\:/Windows/Fonts/arialbd.ttf";

const items = readFileSync(listPath, "utf8")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean)
  .map((l) => {
    const [slug, url] = l.split(/\s+/);
    return { slug, url };
  });

const dir = mkdtempSync(join(tmpdir(), "thumbs-"));
const ok = [];
for (const [i, item] of items.entries()) {
  try {
    const res = await fetch(item.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const file = join(dir, `${String(i).padStart(2, "0")}.jpg`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    ok.push({ ...item, file });
  } catch (err) {
    console.error(`skip ${item.slug}: ${err.message}`);
  }
}
if (ok.length === 0) {
  console.error("No thumbnails downloaded");
  process.exit(1);
}

const inputs = ok.flatMap((it) => ["-i", it.file]);
const filters = ok.map(
  (_, n) =>
    `[${n}]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},` +
    `drawtext=fontfile='${FONT}':text='${n + 1}':x=8:y=8:fontsize=32:fontcolor=yellow:box=1:boxcolor=black@0.7[v${n}]`,
);
const layout = ok.map((_, i) => `${(i % cols) * W}_${Math.floor(i / cols) * H}`).join("|");
const stack =
  ok.length === 1
    ? "[v0]copy"
    : `${ok.map((_, n) => `[v${n}]`).join("")}xstack=inputs=${ok.length}:layout=${layout}:fill=black`;
execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", `${filters.join(";")};${stack}`, outPath]);
rmSync(dir, { recursive: true, force: true });

ok.forEach((it, n) => console.log(`${n + 1} ${it.slug}`));
console.log(`sheet -> ${outPath}`);
