# When does the ice let go?

December 27, 2026 · Windows PC · M2, Y15 and F32 · starting point `fd3fee306`

Sirui liked the way the liquid and ice met on the table. He wanted to see what happened when Duh pushed a cube over the edge.

## The last point of contact

![Before. The cube keeps the same face upwards as it sinks through the edge.](before-lip.webp)

A 16 px cube reached the front at 30 px/s. In the first 67 ms it travelled only 2 px outwards and fell 9.6 px. The desk still sat under almost half the cube.

![After. The ice rocks forward, loses its shadow, turns and drops away.](after-lip.webp)

The same seven instants, enlarged from the WebGL mug canvas. The two strips use a schematic edge behind the rendered ice so the last contact stays legible. At 67 ms the centre is still 7.8 px above the table. The edge presses against the sliding underside until the cube leaves with the speed and rotation it picked up there. A hard strike can still send it straight off.

We checked the eight corners of the rendered boxes at 120 Hz for three edges, three starting angles and four speeds with some sideways drift. Across 1,395 poses no corner penetrated the desk by more than 0.00001 px. The ice itself has rounded corners. This is a rigid box approximation for a nearly flat slide.

## A drop between frames

A phone can advance the liquid once for every three frames. A drop that had already left the edge used to appear at the top of its fall. In one seeded replay the two schedules disagreed by 3.92 px. With the release time carried through the flow steps, both put the centre 24.08 px below the top of the desk, with a vertical scale of 0.804 and the same 138.00 cubic pixels of liquid released. A half-second drying wake starts a visible fall with its sound. In a separate check a drop already aged 310 ms was drawn on wake and moved down on the next frame.

## The desk diary

![Before. Four actions and three labels precede the three opening notes.](before.webp)

![After. The actions lead to the desk, the house and the diary.](after.webp)

The portrait gives way to the record. The papers tilt. The opening had assigned both movements to the portrait. Now the project card and the diary point to the same interaction, and the download stays with the instructions for reproducing it.

On the driving project the cab lost its bend when unused CSS was removed. Separate hover and focus selectors survived the production cleanup. The animated cab moved in the browser and stayed still with reduced motion.

## The first requests

The homepage, CV, blog index, desk diary, driver project and DesignWeaver each requested both syntax palettes. Twelve cold visits across the two themes made 24 such requests before and zero afterwards. First contentful paint moved in both directions. A separate Ruby example rendered with Kramdown and Rouge switched its keyword from black to green and back. Inline code alone loads neither sheet.

## Small capitals

![The guide’s first section in sentence case on the left and synthetic small capitals on the right. Chromium above, WebKit below.](caps.webp)

I kept sentence case in Field notes. The words “a website” lose much of their weight in WebKit when the browser shrinks capitals. Neither Newsreader file includes small-cap forms. At 390 px the guide title kept its two lines and none of the six section headings changed height in either browser. Both engines ran on Windows. The Mac comparison is still open.

The local evidence folder `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-turn-page` holds the browser probes, source snapshots, raw frames and measurements. Slow hardware still needs a separate check.
