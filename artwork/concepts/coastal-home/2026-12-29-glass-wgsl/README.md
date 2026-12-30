# The tide pools had stone lids

The [beach study](../2026-12-29-beach-wgsl/README.md) saw only four glass samples from offshore. A single close inspection found that the original sandstone closures crossed both pool mouths. At the larger pool **none of 12,941 isolated glass samples survived** in the full scene.

![Original rock covering the pool, the same frame with the closure under the bowl, and the isolated three-draw WebGPU replay](pool.png)

The [intervention](seat.mjs) lowers the two outer feet and their attached closing faces to about 12 cm below the water, underneath the existing bowls. It changes only the height of 128 sandstone vertices. It leaves the rims, basin floors, pool levels, sand, surf, rocks away from the feet and all triangle indices in place. The intervention was reversed within the capture and the original colors returned exactly. The frame retained the original shadow maps and normals. I then checked [fresh visits in two lights](fresh/README.md). The water appears in both pools. Its colour hardly changes across the larger one at noon.

In the [native geometry test](native.mjs), 305 vertical rays per pool hit sand beneath the footprint before and after. Glass changed from zero first hits to 79 at the smaller pool and 167 at the larger. Existing inclined sand and neighboring rocks remain visible. The 124 closure faces retain their exact area vectors, including a preexisting collapsed face and a tiny upward-facing sliver. The 256 adjoining sides retain their orientation. The browser normally drops collapsed faces during index optimization, so the guarded intervention needs the original geometry handle before that pass.

## One paired still

The [camera](frames.json) looks down from above the larger pool. The experiment borrows the 384 × 384 half-float reflection target and keeps its visibility rules, including hidden ocean and transmissive objects. This is an upright inspection camera, separate from the normal underwater reflection projection. The actual dry beach, wet tideline and opaque pool glass supply 18,044 triangles. Both APIs receive the same geometry, matrices, sun, lighting textures, repaired sand, shoreline and swash atlas at five seconds. Reference images are removed before WebGPU upload.

The [measurements](samples.csv) show identical coverage and labels. Three glass samples differ in linear color, by at most 1/32768. All glass albedo, normal and roughness samples agree. After the change, 11,451 glass samples agree with the full WebGL frame on both original RGBA and depth within one 24-bit step. Of those, 11,448 also match WGSL color exactly. Setting glass metalness from 0.12 to zero changes every exposed sample by more than 1/1024 and leaves both sand draws untouched. Disabling wave run-up has no effect in this particular view. The still does not test wave motion, moving reflections or frame cost. The water is still visually flat.

## Reproduce

Run `python verify.py` here for the archived gates. For a new measurement use a fresh external `WORK`, a local site at port 8080, Node, Chromium Playwright, NumPy and Matplotlib. The original site used `0e5c0ead26`. The optional `--legacy` flag substitutes the earlier coast initializer in the lab browser if the fix is now present in the checkout. It assumes the new export is called `seatTidePools`. Run these commands from the site root.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-glass-wgsl).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:OUT="$env:WORK/raw-approach"
node "$env:STUDY/native.mjs"
node "$env:STUDY/prepare.cjs" --legacy
node "$env:WORK/still.cjs"
node "$env:WORK/pool.cjs" gpu
python "$env:STUDY/collect.py"
python "$env:STUDY/verify.py" "$env:WORK/samples.csv"
```

The [generator](prepare.cjs) derives its harness from the earlier beach study. The first attempt at the intervention could not match the decoded triangle layout after index optimization and stopped. The retained run uses the pre-optimization handle, checks the actual vertex count and tests the restored frame. The raw inputs stay outside the repository.
