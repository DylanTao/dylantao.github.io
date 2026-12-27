# From the listening seat to the beach

On November 20 Sirui asked why the 3D house still fell short of the drawings. The [drawing review](../../../../docs/house-drawing-review.md) compares individual spaces. Here I wanted to see what a different eye height could explain before moving a wall.

## The listening room

[The seated drawing](../2026-11-19/speakeasy-01.png) places the eye 1.20 m above the floor. The first two frames use the same place and the same 74° lens. Only the eye and its target move down 40 cm. On the right the seated landmark faces the cabinet. The [December 27 check](../2026-12-27-listening/README.md) confirmed that the film uses the standing position from Walk. The seat is its fallback.

![Standing and lowered views from the aisle, followed by the view from the bench](counter.webp)

The disc clears the horns in all three pictures. Lowering the eye shows more of the records and brings the lamp across the left horn. From the bench the stools line up in front of the record shelf, and the lift gate fills the space where the drawing shows blue water. I would try a small lamp shift before changing the cabinet.

## The stair and the table

[The middle panel](../2026-11-21/three-passages.png) puts the stair, record wall and supper table in one view. I started at the lower landing and checked the table from the gallery.

![The bottom landing on the left and the view from the upper gallery on the right](gallery.webp)

At the foot of the stair, the doorway gives a glimpse of the counter, a stool and part of a horn. The ray to the stone meets plaster after 2.47 m. The rays to the two tables meet the deck and gable. Upstairs both rays reach walnut. I would tell this part in two views. A wider lens from the lower step would still have those walls in the way.

## The lift from the beach

In the [cliff section](../2026-11-19/speakeasy-01.png), a sliver of warm light tells you where the car is. I stood on the sand 1.38 m inland of the mapped waterline. All three frames show the same central 500 pixels of a 1440 × 900 view, with the full height intact.

![The same view from the beach with the lift at the top, halfway down and at the bottom](beach.webp)

The cab moves 6.451 m. Its floor is easy to follow. The glow at the upper stop all but disappears halfway down. Compared with the first frame, 17,368 pixels changed at halfway and 10,948 at the bottom. The return to the top reproduced the first frame exactly.

![View through the moving car’s glass and a second view of the beach gate from the sand](threshold.webp)

Looking out from the cab at a height of 1.55 m, the horizon survives. Only the tip of the rail enters the lower left. From the second spot on the sand, the arch and the gate separate, though the rock still hides the threshold. My next test would put a narrow warm light on the moving edge and check that the lower arch remains distinct. Can someone on shore tell which way the car is going?

## How to repeat the comparison

December 25, 2026 · `work/drawings-1225` · [Measurements and camera positions](measurements.json)

The served house shell and bar match revision `703933734` byte for byte. The only differences in the parsed manifest are the signature and digest of the static light cache. The lab used the served cache (`9ea214e4`). Use that build when comparing brightness.

The [probe](probe.cjs) uses the local Docker build on port 8080. It opens Chromium in the scene lab with Photoreal, standard quality, reduced motion and the date fixed to December 25 in La Jolla. It hides the controls and uses the live models. Only the test tab exposes the lift’s existing `stageFilm` function. The pictures show three stationary poses with closed doors. Checking the walk, doors and travel time needs a separate visit.

Each sightline samples the first visible architectural mesh that intersects one ray to a landmark. Even glass counts. Use the frames to judge the whole object. A pixel counts as changed if any colour channel in the original PNG differs by more than 12 on a scale of 0 to 255. The return to the upper stop measures variation without any change of pose.

From the repo root after installing the site’s Node dependencies, choose a new output directory. The [plate script](sheets.cjs) uses ImageMagick 7 and the Windows fonts Georgia and Segoe UI.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-25-drawings"
$frames = ".jekyll-cache/visual-qa/drawings-repeat"
node "$study/probe.cjs" $frames
node "$study/sheets.cjs" $frames
```

The PC archive is `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-drawings/`, with the original PNGs under `drawings-1/` and `drawings-2/`. The first table ray fell between the two tables. The second pass targets each walnut top separately, adds a second shore angle and hides the remaining overlay button. Both passes gave the same pixel counts.
