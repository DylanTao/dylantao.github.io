# Two circles and a small lamp

## Question · December 27

Sirui’s November 20 brief was to bring the built rooms closer to the approved drawings. [Before the move](../2026-12-27-listening/night.webp), the lampshade cut into the left horn wherever I sat.

## The same bench at 21:00

![Both horns and the stone medallion from the near seat](lit-bench.webp)

| Middle                                                        | Far end                                                                      |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![A gap between the shade and the bell](lit-middle-seat.webp) | ![The record shelves and the curve of the horn](lit-wing.webp)               |
| **Standing at 15:12**                                         | **Standing at 21:00**                                                        |
| ![The counter, cup and horn in daylight](late-stand.webp)     | ![The shade clears the speaker and the centre disc at night](lit-stand.webp) |

## What I kept

Sixteen centimetres left little clearance at the far seat. I moved the fixture and its light 18 cm along the soapstone. The placement clears the horn and leaves the illuminated disc visible from all four positions. At night the stool backs still disappear into the wood.

## Evidence

Local main from `84c50ad75`. The [Blender check](fit_lamp.py) tested all 18 points around the foot against the stone. Both lamps share three meshes. The other fixture stayed fixed. Blender 4.5.9 baked the counter and lamp parts. I exported the shell with geology custody and ran the shell packer. The [delivery script](deliver_lamp.py) takes only those four compressed parts, retaining the mainland bytes. Net growth of the shell and listening pack combined was 60 bytes.

The daylight and night checks use the actual delivered meshes and lamp position, 1440 × 900 on the RTX 3080 Ti. I rebuilt the sunlight and static light data, checked the perches and repeated the native and delivered overlap audits. I kept the previous loading drawings because the trial trace of the library had only 62 strokes. The room cameras and approved artwork are unchanged.

The comparison, intermediate exports, rejected traces and probes are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-amber/`.
