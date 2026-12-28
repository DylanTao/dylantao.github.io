# A stroke through the light

December 27, 2026 · U1 · Windows desktop · local main from `f5b6d7c2d`

![Two hands extended towards kelp, with a stripe of sunlight passing over one wrist](reef.webp)

Until now the visitor vanished beneath the surface. Try looking a little down at the sand and swimming forward. The hands reach forward low in the frame and sweep apart. The water ahead stays visible between them. Stop, and the hands settle below the frame.

![One forward swim, from the first reach to the beginning of the next](stroke.webp)

## A moving patch of sun

![The first attempt in grey on the left, and the same avatar reaching into refracted light on the right](compare.webp)

The first pass carried the house lighting underwater. The backs of the hands looked grey against the light on the sand. Now a point on the moving wrist traces the same refracted sunlight as the reef and the fish. The red component of the light fades fastest on a deep dive. The right-hand frame holds the reach for inspection. The wave and posture differ between attempts.

## What moves

Each of the five avatars uses its own shoulders, elbows, wrists and skin. The arms close to a common wrist spacing despite their different shoulder widths. A cycle takes 2.36 metres of travel, about 1.6 seconds of level swimming at full speed. The stroke follows both horizontal travel and the change in eye height during a dive. Bobbing on a swell alone cannot start a stroke.

The visitor still collides with the coast through the upright Walk capsule. This is a first-person gesture. The fingertips have no separate collisions with the sand. The reef loads the motion code on approach. Two skinned meshes carry the stroke. Both leave the primary draw at rest. The existing first-picture budget counts even the new deferred file and comes to under 4 MiB.

![At phone width the hands reach, spread, clear the controls at rest and leave the view on surfacing](portrait.webp)

## Check it

The large sequence comes from holding W at 1080 × 704. The narrow sequence uses a 390 × 884 touch viewport with reduced motion, also driven with W. In that mode the arms stop immediately on release. The pictures are Chromium captures on the Windows desktop. A physical phone remains to be checked. The precise pose comparisons, other rigs, discarded takes and scripts are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-swim-stroke/`.

```powershell
node --test test/pacific-stroke.test.mjs test/pacific-diving.test.mjs test/walk-presence.test.mjs
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
$env:NO_WEBSERVER = "1"
npx.cmd playwright test --config test/visual/public.config.js desk-scene.spec.js --project=desktop-1440 --grep="Walk mode walks on the keyboard" --workers=1
```

The keyboard route enters the shallows, dives looking almost straight down and checks for a moving stroke. It interrupts the dive with orbit, releases the movement key and checks the still pose on return. It interrupts the ascent too. The native model check also interrupts a draw and checks that the visitor gets the original materials and walk pose back.
