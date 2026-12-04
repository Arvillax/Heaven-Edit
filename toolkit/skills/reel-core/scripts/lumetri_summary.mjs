// Summarize the Lumetri stack of a clip from a saved `list_clip_effects` result (the raw output is huge).
// Usage: node lumetri_summary.mjs <list_clip_effects.json> [--json]
// Accepts either the full tool result ({success, data:{components}}) or a bare {components} object.
// Prints one line per Lumetri instance: LUTs (file name + kind), creative intensity, and non-default adjustments.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error("Usage: node lumetri_summary.mjs <list_clip_effects.json> [--json]");
  process.exit(1);
}
const raw = JSON.parse(readFileSync(file, "utf8"));
const data = raw.data ?? raw;
const components = data.components ?? [];

// Non-default values worth keeping (name -> default). Spanish and English UI names.
const DEFAULTS = {
  Temperatura: 0, Temperature: 0, Tinción: 0, Tint: 0, Exposición: 0, Exposure: 0,
  Contraste: 0, Contrast: 0, Resaltados: 0, Highlights: 0, Sombras: 0, Shadows: 0,
  Blancos: 0, Whites: 0, Negros: 0, Blacks: 0, Saturación: 100, Saturation: 100,
  "Película descolorida": 0, "Faded Film": 0, Enfocar: 0, Sharpen: 0, Cantidad: 0, Amount: 0,
};
const SECTION = /^(Corrección básica|Basic Correction|Creativo|Creative|Curvas|Curves|Viñeta|Vignette|HSL secundario|HSL Secondary|Coincidencia y ruedas de color|Color Wheels)/;
const isLut = (v) => typeof v === "string" && /\.(cube|3dl)$/i.test(v.trim());

const stacks = [];
for (const comp of components) {
  if (!/lumetri/i.test(comp.name)) continue;
  const s = { luts: [], adjust: {} };
  let section = "";
  let pendingCreative = false;
  for (const { name, value } of comp.properties ?? []) {
    if (SECTION.test(name) && typeof value === "boolean") section = name;
    if (isLut(value)) {
      const kind = /creativ/i.test(section) ? "look" : "input";
      s.luts.push({ file: basename(value.trim().replace(/\\/g, "/")), path: value.trim(), kind });
      pendingCreative = kind === "look";
      continue;
    }
    if (pendingCreative && /^(Intensidad|Intensity)$/.test(name) && typeof value === "number") {
      s.luts[s.luts.length - 1].intensity = +value.toFixed(1);
      pendingCreative = false;
      continue;
    }
    if (name in DEFAULTS && typeof value === "number" && Math.abs(value - DEFAULTS[name]) > 0.05) {
      const key = section ? `${section.split(" ")[0]}.${name}` : name;
      s.adjust[key] = +value.toFixed(1);
    }
  }
  stacks.push(s);
}

if (flag === "--json") {
  console.log(JSON.stringify({ clip: data.name, start: data.start, stacks }, null, 1));
} else {
  console.log(`${data.name ?? "clip"} @${data.start ?? "?"}s — ${stacks.length} Lumetri layer(s)`);
  stacks.forEach((s, i) => {
    const luts = s.luts.map((l) => `${l.kind}:${l.file}${l.intensity != null ? ` ${l.intensity}%` : ""}`).join(" + ") || "no LUT";
    const adj = Object.entries(s.adjust).map(([k, v]) => `${k}=${v}`).join(", ") || "no adjustments";
    console.log(`  ${i + 1}. ${luts} | ${adj}`);
  });
}
