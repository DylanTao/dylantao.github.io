# One stroke at the surface

December 28, 2026 · [U1](../../../../docs/todo.md) · [The first surface stroke](../2026-12-28-surface-stroke/README.md)

Sirui asked for a better transition between swimming on the surface and diving. I looked down at the same pair of hands in seven drawings. In four I could see nothing but water. In the realistic one the palms rose about three centimetres clear of the wave and went back under without disturbing it.

## Where the hands went

![A phone-width swim before the change. Cosmic, Paint, Thermal and Silkscreen cover the hands.](before.webp)

![The same seven looks after the change, with two hands rising through each drawing.](after.webp)

From left to right the strips show the daylight view, Cosmic, Field Guide, Paint, Pencil, Thermal and Silkscreen. These are separate reaches during a swim at 390 × 884 in Chromium. The swell, distance offshore and exact pose vary.

The drawing pass was treating the visitor like a shadow to leave out of the room. I kept that exclusion on land and on the overhead map. At the surface the drawing now uses the depth of the live scene to tell which side of the wave each fingertip is on. The first comparison left holes along sloping fingers. Allowing one pixel of depth change, capped at 0.001 in the depth buffer, kept their outlines together.

Looking straight down, Cosmic and Paint draw from the light that reaches the eye through the wave. That view can skip the second scene draw. Looking up brings back the horizon treatment. Thermal keeps its narrow ocean temperature range and the warmer hands.

## What disturbed the water

![One frame drawn twice. The left has sharp bands of light. The right keeps the glints and spreads the light between them.](stroke.webp)

Each palm follows the posed hand bone. Crossing the actual wave triangles leaves a small ring at the crossing point. The two sides can enter at different times. The ring changes the light and a little foam over 0.62 seconds of scene time. It has no effect on buoyancy. The tracker ignores dry gaps and skips probes when still, paused, diving or using reduced motion.

I separated reflections, bottom light, sand colour and transmission into strips before changing the water. The harsh shapes came from sunlight focusing on the bottom. [Gernez and colleagues on light near the ocean surface](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2011JC007156) informed the decision to keep brief bright flashes near the surface and reduce their contrast along longer paths. I chose the falloff for this drawing. It is an approximation, without measurements from this particular cove.

## What the camera measured

For each of three frames I held the camera, pose, light and wave still. I drew the prior lighting, the new lighting alone, the new lighting with both palm contacts, then repeated that last draw. The three repeat pairs matched pixel for pixel. The spread below is the standard deviation of weighted display RGB in 8-bit units over the whole canvas. The final column isolates the contact effect by comparing the two views with the new light.

| Moment       | Prior spread | New light | With hands disturbing the water | Pixels changing by over 20 in any channel |
| ------------ | -----------: | --------: | ------------------------------: | ----------------------------------------: |
| Hands rise   |        49.76 |     31.87 |                           31.52 |                                      4.6% |
| Hands return |        51.84 |     31.96 |                           31.24 |                                      7.4% |
| Wave spreads |        50.18 |     27.94 |                           28.01 |                                      3.1% |

The instrumented 1080 × 704 swim spent 21 ms in 1,170 height probes combined. The timer reported whole milliseconds. The median moving frame interval was 16 ms. This visit includes readbacks and measures only this PC.

[The five rigs](../../../../test/pacific-stroke.test.mjs), [the drawing pass](../../../../test/print-look.test.mjs) and [the light distribution](../../../../test/sea-optics.test.mjs) have repeatable checks. The narrow browser completed the swim, dive and return, including a second trip with reduced motion and zero palm probes. I still want a real phone check of steering, depth and frame pacing.
