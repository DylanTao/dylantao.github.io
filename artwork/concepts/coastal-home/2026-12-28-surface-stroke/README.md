# A stroke at the surface

December 28, 2026 · U1

From the shore I could dive, swim and look back up at the sun. As soon as I came up for air the swimmer stood upright. Looking down, the shoulder and collar filled the bottom of the picture.

![Looking down while floating before and after, then reaching forward and sweeping out](shore.webp)

The shoulders now follow the water near the eye. The body leans forward during a stroke and eases back when the visitor stops. The arms reach forward and skim the wave, then pull apart beneath it. The visitor can turn to look at the sand without dragging both hands down. Walking takes over when the feet find the ground. A dive still follows the direction of the gaze.

## Five pairs of wrists

[Measured wrist positions](wrists.csv) come from the five shipped skeletons. At full reach the wrists rose 3.4 to 3.5 cm above the sampled water level. After 1.18 m of travel they were at least 49 cm apart and 3.7 cm below that level. At rest they came to about 26 cm below it. The surface cycle counts horizontal travel. A swell alone cannot start a stroke. Reduced motion stops it on release.

![The surface, a reach, the bottom and the return at phone width](phone.webp)

A shoulder follows one height sample near the camera. The two hands can meet the visible wave at different times. This is a first-person swimming gesture. The hands do not displace the water. There is still a sharp edge where the water covers a sleeve.

## Repeat

The comparison uses Chromium with D3D11 on Windows. A public Walk at 1080 × 704 and a 390 × 884 touch emulation use the same visitor and a fixed 1 pm. The placement hook starts the test on the beach. W takes the swimmer offshore. The on-screen controls handle Dive and Surface. Both visits use reduced motion. The earlier wide visit used `572477d3d`. The sequence crosses moving water, so the wave phase and travel distance vary. A physical phone remains to be checked.

Run `node --test test/pacific-stroke.test.mjs test/pacific-diving.test.mjs test/walk-presence.test.mjs test/walk-head-exclusion.test.mjs`. The local archive at `site-takeover-worktrees/tools/out/2026-12-28-surface-stroke` holds the three pose trials, the controller test, `public.cjs`, `rig.mjs` and the source captures.
