import { Composition, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/Montserrat";
import { z } from "zod";
import maquillajeTranscript from "./data/maquillaje-transcript.json";
import tipsTranscript from "./data/maquillaje-tips-transcript.json";
import sec05Transcript from "./data/sec05-transcript.json";

const { fontFamily } = loadFont("normal", { weights: ["800"], subsets: ["latin", "latin-ext"] });

// Matches the Premiere sequence: 1080x1920 at 23.976 fps.
const FPS = 24000 / 1001;
// Same length as the burned-in captions clip it replaces (0 – 30.53 s).
const DURATION_IN_FRAMES = 732;

export const captionsSchema = z.object({
  // Which Premiere transcript export to caption (times are in sequence time).
  transcript: z.enum(["maquillaje", "tips", "sec05"]),
  // Fix transcription typos: exact transcript word -> displayed word (punctuation drives page breaks).
  corrections: z.record(z.string(), z.string()),
  // Words (without punctuation, lowercase) that get the big highlighted treatment.
  keywords: z.array(z.string()),
  textColor: z.string(),
  keywordColor: z.string(),
  // Vertical position of the small caption line, in pixels.
  top: z.number(),
  maxWordsPerPage: z.number(),
  // Glowing white words + metallic shimmer on keywords.
  shine: z.boolean().optional(),
  // Darker tone at the edges of the metallic keyword gradient (defaults to the brand taupe).
  keywordEdgeColor: z.string().optional(),
});

type Props = z.infer<typeof captionsSchema>;

type Word = {
  text: string;
  startMs: number;
  endMs: number;
};

type Page = {
  words: Word[];
  keyword: Word | null;
  startMs: number;
  endMs: number;
};

type TranscriptWord = { text: string; start: number; duration: number };
type Transcript = { segments: { words: TranscriptWord[] }[] };

const TRANSCRIPTS: Record<Props["transcript"], Transcript> = {
  maquillaje: maquillajeTranscript,
  tips: tipsTranscript,
  sec05: sec05Transcript,
};

type RawWord = Word & { raw: string };

const PUNCTUATION = /[.,?¿!¡]/g;
const PHRASE_END = /[.,?!]$/;

// Transcript times are already in the Premiere sequence timeline.
const getWords = (transcript: Props["transcript"], corrections: Record<string, string>): RawWord[] =>
  TRANSCRIPTS[transcript].segments.flatMap((segment) =>
    segment.words.map((word) => {
      const raw = corrections[word.text] ?? word.text;
      return {
        raw,
        text: raw.replace(PUNCTUATION, ""),
        startMs: Math.round(word.start * 1000),
        endMs: Math.round((word.start + word.duration) * 1000),
      };
    }),
  );

const LINGER_MS = 700;

const buildPages = (WORDS: RawWord[], keywords: string[], maxWords: number): Page[] => {
  const keywordSet = new Set(keywords);
  const pages: Page[] = [];
  let current: Word[] = [];

  const flush = (keyword: Word | null) => {
    const all = keyword ? [...current, keyword] : current;
    if (all.length === 0) {
      return;
    }
    pages.push({
      words: current,
      keyword,
      startMs: all[0].startMs,
      endMs: all[all.length - 1].endMs,
    });
    current = [];
  };

  const isKeyword = (word: Word | undefined) =>
    word !== undefined && keywordSet.has(word.text.toLowerCase());

  WORDS.forEach((word, i) => {
    if (isKeyword(word)) {
      flush(word);
      return;
    }
    current.push(word);
    if (PHRASE_END.test(word.raw)) {
      flush(null);
      return;
    }
    // Keep the words that lead into an upcoming keyword on the keyword's page,
    // so it reads "sesión de / fotos" and "reserva tu / cita".
    // Only look ahead within the current phrase (up to the next comma or period).
    const window = WORDS.slice(i + 1, i + 1 + maxWords);
    const phraseEnd = window.findIndex((w) => PHRASE_END.test(w.raw));
    const ahead = phraseEnd >= 0 ? window.slice(0, phraseEnd + 1) : window;
    const keywordOffset = ahead.findIndex((w) => isKeyword(w));
    if (keywordOffset >= 0) {
      if (current.length + keywordOffset > maxWords) {
        flush(null);
      }
      return;
    }
    if (current.length >= maxWords) {
      flush(null);
    }
  });
  flush(null);

  // Keep each page on screen until the next one starts, without lingering over long pauses.
  return pages.map((page, i) => {
    const next = pages[i + 1];
    const end = next ? Math.min(next.startMs, page.endMs + LINGER_MS) : page.endMs + LINGER_MS;
    return { ...page, endMs: end };
  });
};

export const CaptionsComposition = () => {
  return (
    <Composition
      id="Subtitulos"
      component={Captions}
      schema={captionsSchema}
      durationInFrames={DURATION_IN_FRAMES}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{
        transcript: "maquillaje",
        corrections: {},
        keywords: [
          "boda",
          "cumpleaños",
          "fotos",
          "arreglar",
          "profesional",
          "studio",
          "evento",
          "bella",
          "estrés",
          "social",
          "glam",
          "bien",
          "momento",
          "cita",
        ],
        textColor: "#FFFFFF",
        keywordColor: "#D8BFA4",
        top: 1060,
        maxWordsPerPage: 3,
      }}
    />
  );
};

// "Secuencia 05 v2" (3 tips): A-roll ends at 34.45 s.
export const Sec05CaptionsComposition = () => {
  return (
    <Composition
      id="SubtitulosSec05"
      component={Captions}
      schema={captionsSchema}
      durationInFrames={826}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{
        transcript: "sec05",
        corrections: {
          Numero: "Número",
          uno: "uno.",
          "2.": "dos.",
          "3.": "tres.",
          Retiras: "retiras",
          // "aquí te van tres tips": show the digit so only "tips" pops as a keyword.
          tres: "3",
          maquillaje: "maquillaje.",
        },
        keywords: [
          "evento",
          "tips",
          "uno",
          "cara",
          "dos",
          "piel",
          "producto",
          "suavemente",
          "tres",
          "labial",
          "comer",
          "dormir",
          "profesional",
          "studio",
          "cita",
        ],
        textColor: "#FFFFFF",
        // Champagne gold halfway between the brand taupe (#D8BFA4) and bright yellow (#FFD23F).
        keywordColor: "#ECC972",
        keywordEdgeColor: "#CA9E41",
        top: 1060,
        maxWordsPerPage: 3,
        shine: true,
      }}
    />
  );
};

// "maquillaje tips" sequence: voice ends at ~31.9 s.
export const TipsCaptionsComposition = () => {
  return (
    <Composition
      id="SubtitulosTips"
      component={Captions}
      schema={captionsSchema}
      durationInFrames={766}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{
        transcript: "tips",
        corrections: {
          estas: "estás",
          aqui: "Aquí",
          "diferente?": "diferente.",
          asi: "así",
          profecional: "profesional",
          olvide: "olvide.",
          escribenos: "escríbenos.",
        },
        keywords: [
          "error",
          "base",
          "cuarteó",
          "diferente",
          "hidratación",
          "tono",
          "durabilidad",
          "fotos",
          "profesional",
          "studio",
          "guarda",
          "escríbenos",
        ],
        textColor: "#FFFFFF",
        keywordColor: "#D8BFA4",
        top: 1060,
        maxWordsPerPage: 3,
      }}
    />
  );
};

const SHADOW = "0 4px 18px rgba(0, 0, 0, 0.55), 0 2px 4px rgba(0, 0, 0, 0.6)";
// Soft white/champagne halo layered over the dark shadow so text glows but stays readable on light shots.
const GLOW_SHADOW = `0 0 10px rgba(255, 255, 255, 0.85), 0 0 24px rgba(255, 236, 205, 0.65), ${SHADOW}`;

const SmallWord: React.FC<{ word: Word; nowMs: number; color: string; shine: boolean }> = ({
  word,
  nowMs,
  color,
  shine,
}) => {
  const { fps } = useVideoConfig();
  const visible = nowMs >= word.startMs;
  const progress = visible
    ? spring({ frame: ((nowMs - word.startMs) / 1000) * fps, fps, config: { damping: 14, stiffness: 220 } })
    : 0;

  return (
    <span
      style={{
        display: "inline-block",
        opacity: progress,
        transform: `translateY(${interpolate(progress, [0, 1], [18, 0])}px)`,
        color,
        marginRight: "0.28em",
        textShadow: shine ? GLOW_SHADOW : SHADOW,
      }}
    >
      {word.text}
    </span>
  );
};

const Keyword: React.FC<{ word: Word; nowMs: number; color: string; shine: boolean; edgeColor: string }> = ({
  word,
  nowMs,
  color,
  shine,
  edgeColor,
}) => {
  const { fps } = useVideoConfig();
  if (nowMs < word.startMs) {
    return null;
  }
  const pop = spring({
    frame: ((nowMs - word.startMs) / 1000) * fps,
    fps,
    config: { damping: 10, stiffness: 200, mass: 0.6 },
  });
  // Shrink long words so they always fit inside the 1080 px frame.
  const fontSize = Math.min(190, 960 / (word.text.length * 0.72));
  const base = {
    fontSize,
    lineHeight: 1,
    transform: `scale(${interpolate(pop, [0, 1], [0.6, 1])})`,
    opacity: Math.min(1, pop * 1.5),
    letterSpacing: -2,
  };

  if (!shine) {
    return <div style={{ ...base, color }}>{word.text}</div>;
  }

  // A highlight band sweeps across the metallic gradient once per keyword.
  const sweep = interpolate(nowMs - word.startMs, [150, 900], [120, -20], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        ...base,
        // Gradient text cannot carry text-shadow, so the glow and readability shadow go in filter.
        textShadow: "none",
        color: "transparent",
        backgroundImage: `linear-gradient(105deg, ${edgeColor} 0%, ${color} 30%, #fff7d6 45%, #ffffff 50%, #fff7d6 55%, ${color} 70%, ${edgeColor} 100%)`,
        backgroundSize: "250% 100%",
        backgroundPosition: `${sweep}% 0`,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        filter:
          "drop-shadow(0 0 10px rgba(255, 233, 178, 0.78)) drop-shadow(0 0 26px rgba(236, 196, 112, 0.5)) drop-shadow(0 4px 10px rgba(0, 0, 0, 0.55))",
      }}
    >
      {word.text}
    </div>
  );
};

export const Captions: React.FC<Props> = ({
  transcript,
  corrections,
  keywords,
  textColor,
  keywordColor,
  top,
  maxWordsPerPage,
  shine = false,
  keywordEdgeColor = "#b39a82",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = (frame / fps) * 1000;

  const pages = buildPages(getWords(transcript, corrections), keywords, maxWordsPerPage);
  const page = pages.find((p) => nowMs >= p.startMs && nowMs < p.endMs);
  if (!page) {
    return null;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        fontFamily,
        fontWeight: 800,
        textShadow: SHADOW,
      }}
    >
      {page.words.length > 0 ? (
        <div style={{ fontSize: 62, lineHeight: 1.15 }}>
          {page.words.map((word, i) => (
            // Transcripts can give two words the same start time; the index keeps keys unique.
            <SmallWord key={`${page.startMs}-${i}`} word={word} nowMs={nowMs} color={textColor} shine={shine} />
          ))}
        </div>
      ) : null}
      {page.keyword ? (
        <Keyword word={page.keyword} nowMs={nowMs} color={keywordColor} shine={shine} edgeColor={keywordEdgeColor} />
      ) : null}
    </div>
  );
};
