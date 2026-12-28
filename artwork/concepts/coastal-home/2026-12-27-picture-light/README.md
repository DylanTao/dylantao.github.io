# At the kitchen door

December 27, 2026 · 3D-F, 3D-H and X1 · starting at `f78d69571`

![The same lunch walk before and after. Through the opening between the range hood and the shelves, the glasses and eyes become visible.](door.webp)

At two in the afternoon I could see the handles on the stove across the kitchen. I could barely see the face of the person walking towards me. These are the regular views on the walk, 8.85 seconds in.

## A light for the passage

The [three recesses](../2026-12-27-raking-light/README.md#three-steps) have their own lamps. I tried projecting those short lamps out over the passage. Even at full power the face went dark between them. I left the small lamps where they were and gave the passage a longer source.

![Looking along the three arches and up at a bracket. At left the kitchen in the afternoon, at right the same views with the evening light.](wall.webp)

Three arms hold a slim bronze rail against the limestone. Three 1.08 m lenses face the floor, 2.27 m up. On the first try the lenses faced the sky and the top of each mounting plate stood clear of the bevel. I [tested the fit](../../../../test/coastal-gallery-rail.test.mjs) at nine points per plate against the delivered wall.

The rail takes the three reflected light samples that used to sit inside the recesses. The little lamps still light the sculptures directly. This keeps the house at 28 practical sources for diffuse transport. The rack and lenses add two meshes. Both the gallery and architecture now use all 18 available direct line slots. The wall cuts off the rail’s direct light behind the niches.

## Three steps

![Across each row Sirui passes three arches. The first pair of rows shows the earlier and current afternoon light, the second pair the same walk in evening light.](steps.webp)

I held the camera relative to the face at 7.90, 8.85 and 9.80 seconds. For the last two rows I kept the lunch walk and set the sun and lamps to 7:02 pm. That evening walk is a lighting comparison. The routine at that hour takes a different path.

| Light             | First arch | Middle | Last arch |
| ----------------- | ---------: | -----: | --------: |
| Afternoon, before |       25.5 |   25.0 |      25.8 |
| Afternoon, rail   |       51.5 |   53.6 |      41.3 |
| Evening, before   |       12.4 |   13.1 |      10.7 |
| Evening, rail     |       42.4 |   46.1 |      29.2 |

These are mean greyscale values from 0 to 255 in the same 185 × 146 pixel crop. For scale, the patch of kitchen wall under the shelf averaged 152 and the [shaded beds of exposed sandstone](../2026-12-27-raking-light/README.md) averaged 91. These are screen readings from different views. The passage still looks sheltered.

The shadow near the last arch is deliberate. What looked strange was the step into the kitchen. The soffit, shelf and pendant all began to light the face within ten centimetres. Their light now rises over 48 cm at that doorway. At 9.80, 9.90 and 10.00 seconds, the face went from 25.8 through 48.7 to 69.1 before. Now it reads 41.3, 39.3 and 41.9, then 51.9 at 10.10 seconds.

## The first frame of a visit

Film and Boat hold the last complete picture of the house until the coast is ready. Eleven rooms finished preparing under that picture, then waited to fade over a frame the tour could only draw once they appeared. They can now appear while the entrance is still on screen. A normal room change still gets its fade.

I started each tour in a new Chromium page with motion enabled and the saved light field loaded. For the comparison I switched off only the two changes to the hold in the same build. The order was Film with the old wait, Film with the fix, Boat with the fix, Boat with the old wait.

| Time from ready to visible, median over 11 rooms | Old wait | While held |
| ------------------------------------------------ | -------: | ---------: |
| Film                                             |   313 ms |       4 ms |
| Boat                                             |   371 ms |       2 ms |

Total time to the first shot varied more with order. Film took 6.31 and 1.05 seconds. Boat took 7.64 and 1.25 seconds in the reverse order. That leaves the speed of first entry open. With the planting download held, I also checked the still frame, Cancel, focus, retry and the first shot of both tours. [The queue checks](../../../../test/coastal-visit-reveal.test.mjs) cover cancellation on either side of a draw.

The trials, original frames, scripts, two geometry audits and timing records are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-picture-light/` on the PC.
