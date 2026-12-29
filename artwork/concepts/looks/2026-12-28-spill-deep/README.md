# A turning cube between Duh and the mug

December 28, 2026 · [M2](../../../../docs/todo.md#m2-the-spill) · PC

## What happens after Duh stops?

Sirui wanted the ice to move as Duh rolled through the spill. In one throw the mug caught the cube. The cube kept turning after Duh stopped, until one corner was 5.43 desk pixels inside the shell.

## The same throw twice

![Sections through the ice and the shell after 1.2 seconds. The corner crossed into Duh in the first throw. In the second, the shell gave way as the corner turned.](contact.webp)

The two sections are at the height of the top of the ice. The graph measures the distance the nearest point on the cube has crossed into the sphere in three dimensions. The dashed line marks the end of Duh’s roll.

## What changed

Duh now gives the cube room when it cannot slide any closer to the mug. The feet can stop while the cube is still turning. The shell and loose pieces advance to the same instant before drawing, and losing speed on a landing leaves the rest of the bounce intact.

I replayed [77,760 single-piece throws](trials.csv) in each version at 20, 30, 60, 120 and 144 Hz. Each row varies nine starting positions across the desk, 24 along its depth and 18 launch velocities. The first version had overlap in 7,851 throws, including 3,585 during recovery. None exceeded a millionth of a desk pixel in the second version. Each trial conserved the mass of the ice.

This checks the contact geometry of one resting cube or pearl with a fixed mug, on a dry surface or a uniform wet film. A fresh pour with several pieces, the shape of a real puddle and timing on a slower machine need separate checks.

## Record

Local branch `codex/local-1228-spill-deep` from `a34f6ade1`. The models, scripts, intermediate checks and traces are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-spill-deep/`.
