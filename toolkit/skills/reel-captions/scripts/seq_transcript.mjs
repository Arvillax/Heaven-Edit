// Build a sequence-time transcript (Premiere export format) from per-clip whisper transcripts.
// Usage: node seq_transcript.mjs <clips.json> <out.json>
// clips.json: [{ "transcript": "<path to transcribe.py output>", "start": <sequence s>, "inPoint": <source s>, "outPoint": <source s> }, ...]
// transcribe.py output has top-level `words: [{ w, start, end }]` in source time.
import { readFileSync, writeFileSync } from "node:fs";

const [clipsPath, outPath] = process.argv.slice(2);
if (!clipsPath || !outPath) {
  console.error("Usage: node seq_transcript.mjs <clips.json> <out.json>");
  process.exit(1);
}

const clips = JSON.parse(readFileSync(clipsPath, "utf8"));
const cache = new Map();
const words = [];

for (const clip of clips) {
  if (!cache.has(clip.transcript)) {
    cache.set(clip.transcript, JSON.parse(readFileSync(clip.transcript, "utf8")));
  }
  const { inPoint, outPoint, start } = clip;
  for (const w of cache.get(clip.transcript).words) {
    // Keep a word when its midpoint falls inside the used source range.
    const mid = (w.start + w.end) / 2;
    if (mid < inPoint || mid > outPoint) continue;
    const s = Math.max(w.start, inPoint) - inPoint + start;
    const e = Math.min(w.end, outPoint) - inPoint + start;
    words.push({ text: w.w, start: +s.toFixed(3), duration: +(e - s).toFixed(3) });
  }
}

words.sort((a, b) => a.start - b.start);
writeFileSync(outPath, JSON.stringify({ segments: [{ words }] }));
console.log(`${words.length} words -> ${outPath}`);
console.log(words.map((w) => `${w.start.toFixed(2)} ${w.text}`).join(" | "));
