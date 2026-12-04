import { Composition, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/NotoColorEmoji";
import { z } from "zod";

const { fontFamily } = loadFont("normal", { subsets: ["emoji"] });

// Matches the Premiere sequence: 1080x1920 at 23.976 fps.
const FPS = 24000 / 1001;

const emojiSchema = z.object({
  char: z.string(),
  // Frames relative to the start of this overlay (placed at 00:00:01:00 in Premiere).
  from: z.number(),
  to: z.number(),
  x: z.number(),
  y: z.number(),
  size: z.number(),
  tilt: z.number(),
});

export const emojisSchema = z.object({
  emojis: z.array(emojiSchema),
});

type EmojiProps = z.infer<typeof emojiSchema>;
type Props = z.infer<typeof emojisSchema>;

export const EmojisComposition = () => {
  return (
    <Composition
      id="Emojis"
      component={Emojis}
      schema={emojisSchema}
      durationInFrames={68}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{
        // Timings follow the burned-in captions: "boda" 1.0 s, "un cumpleaños" 1.3 s, "fotos" 3.2 s.
        // Sides alternate so the presenter's face stays clear.
        emojis: [
          { char: "💍", from: 0, to: 14, x: 850, y: 720, size: 190, tilt: 14 },
          { char: "🎂", from: 7, to: 30, x: 230, y: 760, size: 200, tilt: -12 },
          { char: "📸", from: 53, to: 67, x: 850, y: 720, size: 200, tilt: 12 },
        ],
      }}
    />
  );
};

const Emoji: React.FC<EmojiProps> = ({ char, from, to, x, y, size, tilt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (frame < from || frame > to) {
    return null;
  }

  const local = frame - from;
  const pop = spring({ frame: local, fps, config: { damping: 9, stiffness: 180, mass: 0.6 } });
  const out = interpolate(frame, [to - 4, to], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scale = pop * out;
  const rotate = interpolate(pop, [0, 1], [tilt * 2, tilt * 0.4]);
  const float = Math.sin(local / 4) * 6;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y + float,
        transform: `translate(-50%, -50%) scale(${scale}) rotate(${rotate}deg)`,
        fontFamily,
        fontSize: size,
        lineHeight: 1,
        filter: "drop-shadow(0 10px 18px rgba(0, 0, 0, 0.35))",
      }}
    >
      {char}
    </div>
  );
};

export const Emojis: React.FC<Props> = ({ emojis }) => {
  return (
    <>
      {emojis.map((emoji) => (
        <Emoji key={`${emoji.char}-${emoji.from}`} {...emoji} />
      ))}
    </>
  );
};
