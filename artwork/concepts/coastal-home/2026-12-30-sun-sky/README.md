# How closely does an independent sky light the cliff?

I regenerated the coastal sky reflection for June 21, 2026 at 3 pm Pacific without using any WebGL sky pixels as input. **All 532,992 active texels passed**, with a maximum error of exactly 1/1024 in a linear RGB channel, identical alpha and a byte-for-byte repeat. Omitting land broke the same limit at 296,036 texels.

I used the new reflection on the eight [sandstone draws](../2026-12-30-lit-cliff/README.md) across three camera poses. The largest channel error among 2,208,927 covered pixels was 0.0001511. Coverage and object IDs matched. The fourth frame, a repeat of the third, matched exactly within each renderer. This test still uses the earlier study's light probes and sun shadows.

![Original and reconstructed sky maps with before and after differences](compare.webp)

In the upper row, the left map is the original WebGL reflection and the right map is the WebGPU reconstruction. The lower panels show the largest linear RGB error at each texel before and after the changes. The red channel reaches full intensity at 1/1024, green at 1/100 and blue at 1/13. Each face is flipped upright separately. The compressed image is only for orientation. [The measurements](measures.json) use the raw buffers.

## What was rebuilt

- The reflection comes from the sky mesh cloned by `makeEnvironment` in `assets/js/home-scene/environment.mjs`. The camera sits at the world origin. The directional lights account for the discs. The camera sees the land, sea and atmosphere.
- The CPU loads `coast.glb` and `hinterland.glb` through the native Draco helper, applies the coast seam and pool steps, and uses `far-field.mjs` to choose the terrain and canopy draws and build the 320 × 320 regional table. It calculates the actual sun, moon and clear weather and builds the atmosphere's transmittance, multiple scattering and 192 × 108 sky tables from the site's model. No GPU output from the reference renderer is used to construct those tables.
- WebGPU draws the top surfaces from above into two 640 × 464 half-float targets. It shades the 120 m sphere from all six cameras in the r164 `PMREMGenerator` capture. A pair of spherical Gaussian sweeps per level makes the eleven active cube levels in a 768 × 1024 atlas. The initial sigma is 0.04 radians. This capture follows the earlier load steps, so the PMREM blur uniform retains the last pole. Turning off land for a second atlas is the sensitivity control. The reconstruction then repeats byte for byte.
- After those draws finish, the runner reads the captured WebGL atlas for scoring and substitutes the new atlas for all four views of the cliff in the earlier lighting test. The same reference hash occurred across all four frames, the earlier rejected run and the larger capture. The ground helper decodes positions and indices. It does not grow the extra foliage that needs the GLB's other attributes. This is a bounded clear-day experiment. It doesn't cover changing weather, sunset, moving reflected objects, time or memory costs.

## What changed the result

Every attempt kept the same 1/1024 test. The first used a JavaScript height raster, analytical cube rays and computed filter coordinates. It missed 7,933 atlas samples. Moving height and cover to hardware rasterization brought that to 5,749. Preparing the transparent pool film before the second terrain survey reproduced the actual draw list but made no difference to these texels. Matching the 120 m sphere and the six r164 cameras brought the count to 5,438.

I then compared two independent API draws of the same inputs before filtering. In [ray.json](ray.json) the ground and canopy channels are height, material kind, unused and coverage. All four matched at all 296,960 cells of each target. The next four channels are distance to the sea in metres, distance to the terrain in metres, vertical ray component and whether the terrain was hit. The vertical direction matched at every one of 393,216 rays, but 196,444 sea distances differed. This changed 85 decisions about whether the ray met land before it reached water, all within 100 m of the camera.

The smaller root of the ray-sphere quadratic subtracts two values measured in thousands of kilometres to resolve distances of metres. The first four failed ray directions predict both recorded distances exactly with and without fused multiply-add. Fusing both the discriminant and the final subtraction in WGSL restored exact sea distances and hit classification in [fused.json](fused.json). The remaining 662 terrain-distance differences were at most 0.0000611 m. This is a match to the installed renderer on the tested device. In a separate numerical conditioning check, moving the linear coefficient one float step shifted the original distance up to 0.488 m on a 256 × 256 ideal negative-Z camera. Rationalizing the root reduced that sensitivity to 0.0000153 m. Changing the shipping equation would require new references for both renderers.

The fifth reconstruction passed at the largest level. One overlapping corner at (47, 976) in the 16 × 16 level still had a red-channel error of 0.00244140625. Rasterizing the actual overlap triangles and their vertex UVs at every level resolved the last discrepancy.

## Reproduce

Use the working tree corresponding to the [lit cliff study](../2026-12-30-lit-cliff/README.md), Node 24 with Float16Array, the repository Playwright installation, Windows Chromium on NVIDIA hardware and the Python packages NumPy and Pillow. Set `$small` to that study's completed 1280 × 720 capture in an absolute external path and `$work` to a fresh external directory. Run from the repository root. The scripts use an isolated intercepted page. No local web server is required once the native capture is on disk.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-30-sun-sky"
node "$study/audit.mjs"
New-Item -ItemType Directory -Path $work
foreach ($phase in 1..6) {
  node "$study/sky.mjs" $small "$work/run$phase" $phase
  node "$study/sky.mjs" $small "$work/run$phase" $phase --check
}
node "$study/check-rays.mjs" 4 | Set-Content -Encoding utf8 "$work/ray.json"
node "$study/check-rays.mjs" 5 | Set-Content -Encoding utf8 "$work/fused.json"
python "$study/test-roots.py" "$work/ray.json"
python "$study/cancellation.py"
python "$study/diff.py" $small "$work/run1" "$work/run6" "$work/compare.webp"
```

`audit.mjs` checks the archived counts and shader hashes without raw files or a browser. Phase 6 runs the final renderer. Phases 1–5 intentionally retain the failed stages. They exit with status 1 when the atlas check fails even when the lit cliff passes. `--check` recomputes terrain and sky input hashes and both comparisons from the files on disk without starting a browser. The `--inputs` flag only validates the CPU inputs. The full atlas check covers the 532,992 texels in allocated cube levels, with exact alpha and a maximum error of 1/1024 per color channel. Unused storage in the atlas is excluded.
