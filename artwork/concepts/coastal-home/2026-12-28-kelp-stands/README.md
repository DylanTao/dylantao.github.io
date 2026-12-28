# From the rock to the canopy

In the [shallow sand comparison](../2026-12-28-sand-light/README.md), the kelp looked like a row of garden plants. Each one had an upright stem, an even spray of leaves and a dark disk at the bottom.

![The old and revised kelp from the side, toward the light and from deeper water. Each pair of stems now has its own reach.](stand.webp)

The [La Jolla habitat study](../../../../docs/sea/la-jolla-underwater.md) describes a canopy above a rocky bottom. I kept the existing plant positions and changed how a plant grows from its rock. The base follows the triangles of the visible shelf. Two stems leave the same holdfast at different angles. One turns with the current near the surface. The shorter one fills the gap below.

In the first trial the blades all pointed the same way. A wider range of angles filled the space but put a long blade across the swimmer's view. The final version shortens that reach and lets blades lower down swing across the current. At very close range a blade can still pass in front of the swimmer.

![The same fronds and rock at two points in the sway, 1.75 seconds apart.](motion.webp)

## What it costs

On a fixed sloping test bed the compact mesh has 80 plants and 28,480 plant triangles, down from 28,800. The full mesh has 120 plants and 102,240 plant triangles, down from 102,720. The complete habitat still uses six draws. The position, normal, colour, motion and index buffers together use 5,440 fewer bytes on compact and 11,040 fewer on full. [Geometry counts](budget.csv) exclude driver overhead. They don't measure frame rate.

## How to check

Run `node --test test/pacific-diving.test.mjs` to check the buried edges, fixed roots, moving blade attachments, clearance below the waterline and both mesh budgets. In the 3D home, walk into the Pacific, dive and look up from below the kelp. The site uses a procedural habitat. The nearby plants and rocks are illustrative.

The Windows Chromium comparisons hold the same camera positions and use the afternoon light at 1 pm. The local comparison with `f8b46e8e7`, intermediate versions, `stand.cjs`, `budget.mjs` and original frames are in `site-takeover-worktrees/tools/out/2026-12-28-kelp-stands`. The two times in the second strip were set directly on the habitat clock. A swim on a physical phone is still outstanding.
