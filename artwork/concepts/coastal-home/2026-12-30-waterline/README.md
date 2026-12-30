# Which side of the waterline is visible?

![Two views of the cliff above. Below, the same view with the shoreline calculation off and on. Teal is ocean. Tan is rock. The dark matte has no surface in this experiment.](shore.webp)

The [moving camera](../2026-12-30-flight/README.md) could look at the cliff from five directions. Now the water can cover the rock. These are surface IDs at the original resolution, reduced for the plate. Dark gaps show where this test has no geometry, including the exposed beach. The colors only identify coverage. The other objects, sky and reflections are still separate work.

The sea starts with the same grid of 51,200 triangles, ten wave components, time and two small shoreline textures. WebGPU moves the vertices, samples the surf and cuts out the pools. It shares the cliff's depth buffer without reading any reference pixels. The inputs add 646,896 tracked bytes and a 144-byte update per view. Producing the surf simulation itself inside this renderer remains open.

## Why order matters

WebGL draws five parts of the rock, the water, then six more parts of the rock. Drawing water last lets it win ties with the sandstone. Matching the order exposed a second problem in the opening 1080p view. A tiny difference in the wave calculation moved one corner of a triangle. [The vertex comparison](STAGES.md) explains how combining a multiplication and an addition in a single rounding step corrected the phase and the accumulation of the waves.

| Change                             | Wrong surfaces at 720p | Wrong surfaces at 1080p | Largest depth error |
| ---------------------------------- | ---------------------: | ----------------------: | ------------------: |
| Water last                         |                     76 |                     147 |         0.000000120 |
| Same order as WebGL                |                      0 |                       2 |         0.000000120 |
| Match wave direction and phase     |                      0 |                       0 |         0.000000120 |
| Match the sum of displacements too |                      0 |                       0 |                   0 |

Each size includes the opening pose twice. The two errors after matching order are the same pixel on those two frames. The depth column rounds up. The [measurement file](water.json) includes the unrounded values and the hashes of both buffers. At the final step, ownership and depth match byte for byte in all twelve views. Ten of 25,921 vertices still have a slightly different projected position in the instrumented opening view. These measurements apply to the tested NVIDIA adapter and compiler.

Across the five distinct poses at each size, water filled 1,693,586 samples. Of those, 127,761 previously showed rock. Disabling the shoreline calculation in the fourth pose changed the visible surface at 28,596 pixels at 720p and 64,317 at 1080p. Moving the clock forward by a quarter second changed 593 and 1,312. All other geometry stayed fixed. The test covers visibility at a fixed instant. It has no frame-rate result.

## The missing strip

![The same two views with the two sand draws absent on the left and included on the right](sand.webp)

An empty strip between rock and sea prompted a second pass with the two beach surfaces already in the coast file. In each image column we looked for empty pixels with rock above and water below. Across the ten distinct captures, the dry beach filled 235,010 and the wet tideline filled 172,342. Together they filled every one of those gaps. They also covered 479,360 samples that previously showed water. Other visible surfaces retained their original IDs and depths.

[The second comparison](sand.json) matches all fourteen draws at both sizes. The two sand meshes need 221,372 additional bytes of buffers in this trial. The test uses their positions and indices. Shading wet sand, water color and reflections still belong to a later pass.

## Repeat

Run `python -B artwork/concepts/coastal-home/2026-12-30-waterline/score.py` to check the results in the archive. Use Node 24, Playwright Chromium on D3D11, Python, Pillow and NumPy for a new comparison. Start with [the flight inputs](../2026-12-30-flight/README.md#repeat) and the same `$stem` absolute prefix outside the checkout. Use a fresh folder for each command. Run from the site root with the same preview on port 8080.

```powershell
$w = "artwork/concepts/coastal-home/2026-12-30-waterline"
$s = "$stem-flight-sea"
$o = "$stem-wave-check"
New-Item -ItemType Directory -Path $s,$o
foreach ($n in 2,3) {
  $env:CLIFF_WIDTH = 640 * $n
  node "$w/native-sea.cjs" "$s/native$n" "$stem-stone-set/light.cjs" "$stem-flight/native$n"
  node "$w/join.cjs" $stem "$s/native$n" $n "$o/point$n" --separate --ocean-last
  node "$w/join.cjs" $stem "$s/native$n" $n "$o/order$n" --separate
  node "$w/join.cjs" $stem "$s/native$n" $n "$o/phase$n" --phase-only
  node "$w/join.cjs" $stem "$s/native$n" $n "$o/sum$n"
}
node "$w/check-ocean.cjs" "$s/native2" "$s/native3"
python -B "$w/score.py" $stem

$f = "$stem-shore-fill"
New-Item -ItemType Directory -Path $f
foreach ($n in 2,3) {
  $env:CLIFF_WIDTH = 640 * $n
  node "$w/native-sand.cjs" "$f/native$n" "$stem-stone-set/light.cjs" "$stem-flight/native$n" "$w/native-sea.cjs"
  node "$w/join.cjs" $stem "$f/native$n" $n "$o/sand$n" --sand
}
python -B "$w/beach.py" $stem
```

[Stage checks](STAGES.md) use `$s/native3` and `$o/order3`. Keep large raw buffers outside this repository. The recorded mismatch counts let another run tell us if the compiler changes.
