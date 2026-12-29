# A chair by the window

There is a chair in the bedroom already. You can see the pool from it. From the landing the chair looks only two steps away.

![Across the top, one tap at the landing takes the visitor past the bed and up to the glass. Below, the same walk starts on the far side of the bed and passes the plant and the lamp.](route.webp)

## What stopped the walk

The short way passes between the wardrobe, the rail and the bed. At one point the gap between the mattress and the rail measures 480 mm, the full width of the walker. The door pulls take up more space. Walk around the foot of the bed instead.

On that route the trailing plant stopped the visitor. The grid for the full coast is a little coarser than the one for the house alone. One stem filled the last open cell beside the bed. The visitor can now brush past the stem and leaves. The pot, bed, wardrobe and rail keep their original boundaries.

A tap could still miss that passage when the search grid put its next point inside the furniture. The search can now try a nearby point on the floor and check the whole step again from the same place. The tap stays where it landed.

## Do we need another seat?

The chair and the wardrobe pull leave 1,187 mm. A bench 570 mm deep would leave 617 mm before anyone put their feet down. Keep the view and the clear floor.

## Checks

- In the delivered rooms the marked walk around the bed covered 9.28 m going out and 9.35 m coming back on the coastal grid. The floor stayed level. The regression in `test/coastal-walk-native.test.mjs` walks both grids in both directions at 15, 30, 60 and 120 frames per second.
- In Chromium with touch emulation at 768 × 1024, a single tap from the landing took the visitor 8.50 m around the bed. The return tap covered 8.31 m. Both stopped within 5 cm of the requested floor point. Each trip started from a fixed pose. The browser supplied the tap and the house supplied the route.
- Raw frames, field probes, the wardrobe trial and tap records are under `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-window-chair/` on the PC.
