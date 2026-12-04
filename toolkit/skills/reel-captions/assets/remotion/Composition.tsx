import { Composition, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/Montserrat";
import { z } from "zod";

const { fontFamily } = loadFont("normal", { weights: ["500"], subsets: ["latin"] });

// Matches the Premiere sequence: 1080x1920 at 23.976 fps.
const FPS = 24000 / 1001;

export const ctaSchema = z.object({
  text: z.string(),
  color: z.string(),
  lineColor: z.string(),
  // Vertical center of the CTA in pixels; the logo ends around y=1169.
  top: z.number(),
});

type Props = z.infer<typeof ctaSchema>;

export const MyComposition = () => {
  return (
    <Composition
      id="CTA"
      component={Cta}
      schema={ctaSchema}
      durationInFrames={56}
      fps={FPS}
      width={1080}
      height={1920}
      // Colors sampled from the client logo; the end card sits on white cloth.
      defaultProps={{ text: "Reserva tu cita", color: "#3c3226", lineColor: "#b39a82", top: 1280 }}
    />
  );
};

export const Cta: React.FC<Props> = ({ text, color, lineColor, top }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 14 });
  const line = spring({ frame: frame - 6, fps, config: { damping: 200 }, durationInFrames: 14 });

  const translateY = interpolate(enter, [0, 1], [28, 0]);
  const letterSpacing = interpolate(enter, [0, 1], [18, 8]);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        transform: `translateY(calc(-50% + ${translateY}px))`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 18,
        opacity: enter,
      }}
    >
      <div
        style={{
          fontFamily,
          fontWeight: 500,
          fontSize: 54,
          letterSpacing,
          textTransform: "uppercase",
          color,
          // Compensate trailing letter-spacing so the text stays optically centered.
          paddingLeft: letterSpacing,
        }}
      >
        {text}
      </div>
      <div style={{ width: 260 * line, height: 2, backgroundColor: lineColor }} />
    </div>
  );
};
