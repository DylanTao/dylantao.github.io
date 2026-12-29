# The opening at the stair

From a boat the terrace needed one fine line along the water. From the table that line was a pane of glass across the first step.

![Before, clockwise from top left. A dark panel closes the foot of the stair. The flight has no handrail. A second panel hangs in front of the steps. The upper landing overlooks the pool.](before.webp)

I turned the glass opaque for these drawings. The visitor already had a way through in the house. I lost it when I drew the longer terrace for the three alternative roofs.

![After, the terrace glass stops beside the first step. The handrail climbs with the stair and turns the corner by the seats. The view from the water shows the full flight.](after.webp)

The bronze post at the foot of the stair gives the glass a place to end. I kept the walnut handrails up both sides and the return around the seats. The bar wall moved 160 mm away from the stair. Its parapet now ends beside the flight.

## What changed in the model

The figures count triangles in the proposed additions and in the objects hidden for each study. The cliff cut is counted separately in the [original drawings](../../../../docs/house/sea-front-massing.md#triangles-added-and-removed).

| Roof    | Hidden | Added |
| ------- | -----: | ----: |
| Stratum | 19,916 |   732 |
| Lantern | 19,340 | 1,320 |
| Wing    | 19,340 | 1,032 |

Each study keeps 2,224 triangles of handrails and posts and drops 24 triangles of duplicate glass. The model on the site and its lighting cache are unchanged by this study.

## Check the walk

The [Blender check](stair.py) sweeps a box 480 mm wide and 1.75 m high past the proposed additions. It covers the approach, all 18 steps, the landing and the turn toward the table. The 21 sections cleared the added geometry in all three drawings. It also checks that the built rails remain visible. This is a check of the proposed walls and glass, separate from the walk in the browser.

Run from the repository root in Blender 4.5.9 with a new output directory. The script renders the four views of the stratum. It leaves the house file untouched.

```sh
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P artwork/concepts/coastal-home/2026-12-29-supper-rail/stair.py -- output-directory
```

On December 29 I used the same cameras and winter noon sun for both sets. The first set used the renderer at `722bed98b`. The PC keeps the original frames and counts in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-supper-rail/`.
