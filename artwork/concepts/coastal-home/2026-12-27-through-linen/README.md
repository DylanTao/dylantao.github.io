# What shows between the two panels

December 27, 2026 · Walk, Onsen · starting from `d811c67bb`

![From the bath the oak passage appears. Coming back, the split reveals the pool and the sea. The original narrow gap is on the left in both rows.](opening.webp)

Both pictures in each row have the same eye and the same walking figure, standing 40 cm from the rail and 5 cm to one side. The top pair faces the upper landing, the bottom pair the bath.

A correction to the [earlier crossing](../2026-12-27-linen/README.md). Walk does have a body. The controller had passed only the resident's position to the cloth. The visitor could go through the linen without touching it.

## The off-centre crossing

I tried giving the visitor the same contact as the resident. The cloth moved. Walking slightly to one side, a fold still passed across the eye before the shoulder could clear it. The original visibility check also stopped the cloth when the eye went past while the shoulders were still underneath.

The visitor now parts the inner edges over the last 66 cm. Within 18 cm of the rail the opening at eye height is about a shoulder wide on a centred approach. A fold already pushed aside by the solver can stay there. Gathering the rest changes the drawn mesh without giving the solver a kick. It approximates a bather drawing the linen aside. There are no individually tracked fingers. With time stopped, the opening follows the visitor's position and closes on exit without playing an animation.

## Checks

- From the landing at x = 2.55 m and from the bath at x = 2.90 m I crossed using the W key at 1180 × 740. I repeated both crossings with the left thumb stick in Chromium touch emulation at 390 × 960 with reduced motion. Each began 1.05 m from the seam on a measured floor. Only the starting position used the lab control. Walk hid the resident and showed its own body in all four crossings. Both panels kept their original two draws and 330 particles. The reduced runs advanced zero solver steps.
- The [mesh test](../../../../test/onsen-noren.test.mjs) casts nine rays over the middle fifth of the view at a 2 m/s approach. First it checks that a camera alone sees the cloth. Then it checks the centre and two offset approaches with the visitor present. The sightlines stay clear through the crossing, including on Pause. Stepping out with time stopped restores the original positions exactly.
- The light patch in the shape of the window is visible on the rear face in both versions. This trial leaves its lighting alone.

The full captures, the rejected contact-only trial and the key and touch traces are on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-through-linen/`.
