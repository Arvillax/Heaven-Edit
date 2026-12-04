# Visual recipe — reference ranges, not rules

Observed in this editor's beauty-salon reels (sequences "maquillaje", "Tips", "Presentacion").
Use them to judge an edit and to ground proposals. Never copy a value or timestamp literally:
adapt every timing to the voice, the music and the footage of the current project.

## Format
- Vertical 1080x1920, 23.976 fps, 48 kHz, ~30–60 s.

## Typical track roles (verify per project; layouts drift)
| Track | Role |
|---|---|
| V1 | A-roll (presenter, usually Sony S-Log3 4K) + end-card background |
| V2 | B-roll stock, intro graphic, logo |
| V3 | Light overlays / transitions, intro flash |
| V4–V6 | Captions, CTA, emojis, extras |
| A1, A4, A5 | SFX |
| A2 | Voice |
| A3 | Music |

## Intro (first ~0.4 s)
- An Essential Graphics "Gráfico" stacked on two tracks: one with Transform Scale Height ~360→100 (vertical squash pop), one with Alpha Adjust "Ignore Alpha" (flash frame).
- Goal: a visual punch before the first word. Any equivalent pop/flash works.

## A-roll motion
- User-confirmed pattern (learned.md): alternate pull-outs 66–73 → 55–59 % (Y offset keeps the face framed, edges never exposed) with push-ins 50 → 55–57 %; jump zooms on phrase changes inside long takes.
- Scale 50 = frame fill for 4K in a 1080x1920 sequence.
- Base: slow push-in (~50→65 over ~5 s) or pull-out (~58→51).
- Energy: punch-ins (+8 to +25 scale) on voice pauses; fast push-ins (~10–12 frames) and reframes (scale + small position shift, face left/center/right) on phrase beats.
- Hook (first ~6 s) needs the most movement; static tripod stretches > ~2 s feel flat.

## B-roll
- Shots ~1.1–2 s (avg ~1.5 s), in groups of 2–3, cut on voice phrases about the topic.
- Speed changes 0.9–2.1x are common; rotate ±90 sideways stock; scale 720p AI clips to ~150.
- Stock: Envato Elements (filenames `description-YYYY-MM-DD-...-utc`), Pinterest (pindown.io), Higgsfield AI (`hf_*`).

## Overlays / transitions
- Light leaks, film burns, "Reel Transition", flashes; ~0.25–0.55 s.
- Placement principle: straddle the cut — start a few frames before, end a few frames after (observed 2–5 frames before, 4–9 after).
- Blend: Screen-like (MCP code 22/10) at 85–100 % for light overlays; Normal for opaque flash transitions.
- Native Premiere transitions only for the final fade (Cross Dissolve ~8 frames).
- Overlay files change per project: locate the overlays folder (see assets.md) or ask the user for the path.

## End card (last ~3 s)
- Light leak (Premiere Composer "Generated Light Leak") bridging into the logo.
- Logo pops from oversized (~230 %) to its rest size in ~0.6 s, holds ~3 s.
- Textured background (e.g. flag cloth) starts a few frames after the logo.
- CTA text under the logo ~0.5–1 s after it lands, in the logo's colors.
- Final fade to black.

## Captions
- Style: small white phrase line built word by word + big keyword in a brand tone, heavy geometric sans (Montserrat 800), keep clear of the face.
- Source: Remotion component (assets/remotion/Captions.tsx) or Transcript Studio .mov.
- Keywords: services, emotions, results, CTA words ("cita", "reserva").

## Emojis — situational
- Only when they reinforce a list or a playful hook (e.g. event types). Always ask before adding.
- Pop on the keyword, alternate sides, never over the face or captions.
