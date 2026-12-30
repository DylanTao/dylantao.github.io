# A strip of sky for the cliffs

The [three offshore cameras](../2026-12-30-surf-post/README.md) face the house on a June afternoon. At the center target 48 m from the first camera, about 98% of the light reaches the eye directly. Air adds roughly 0.0035 red, 0.0052 green and 0.0064 blue in linear units. These are estimates for a point at that distance. Actual surface depths must come from the rendered geometry.

## What the CPU test establishes

[air.mjs](air.mjs) regenerates the atmospheric input from the calendar, the coastal weather model and the scattering equations. The modeled sun matches the key direction inferred from the archived shadow matrices to 1e-10. Its vertical component is 0.86678, above the 0.55 threshold for shafts. Marine fog, rain and cloud cover are zero.

On these rays the scene samples the horizon at 2.5 degrees, so the warped 192 × 108 sky table contributes just rows 44 and 45, with row coordinate 44.28576. The CPU computes both rows after constructing the same size transmittance and multiple-scattering tables as the site, rounding to half precision at each storage step. The analytic integral then combines that light with independent surface color and depth. [air.wgsl](air.wgsl) implements this step for the GPU.

[test-air.mjs](test-air.mjs) compares the CPU path to separate 256-point density integration and direct 128-step sky evaluation along known rays. The check shares the scene's scattering model and physical constants. It uses synthetic colors, distances and D24 depths. No reference image supplies colors. The three poses each include the center target and a grid at 12, 28, 48 and 80 m.

| Camera grid          | Rays | Peak linear error | Over 1/1024 | Alpha changes | Skip air over limit | Force depth 0.95 over limit |
| -------------------- | ---: | ----------------: | ----------: | ------------: | ------------------: | --------------------------: |
| [3 × 3](sparse.json) |  111 |        0.00002614 |           0 |             0 |                 102 |                          87 |
| [5 × 5](score.json)  |  303 |        0.00002760 |           0 |             0 |                 285 |                         243 |

The first grid failed the minimum of more than 100 changed samples in the wrong-depth control. Adding intermediate rows and columns kept every earlier sample and met that count with the same error threshold. The independent horizontal-ray check has a maximum error of 0.00000414. Six guards cover sky, land and sea dissolves, unsupported camera coordinates, earlier fog and low sun.

These results cover CPU arithmetic only. The shader still needs a native comparison on the actual geometry, including any differences in rounding, depth and interpolation. Neither desktop speed nor a full-scene match follows from these checks.

## Repeat and compose

Run from the site root with Node 24 and the atmosphere modules from `b31c7395d9`. The second command deliberately exits 1 at its negative-control check.

```powershell
$test = "artwork/concepts/coastal-home/2026-12-30-air-analytic/test-air.mjs"
node $test
node $test --sparse
```

- Call `airUniforms({view, proj})` with the original GL column-major view and perspective projection arrays. The alias `projection` also works. Defaults are June 21, 2026 at 15:00 Pacific. Pass the actual `hazeDissolve` pair if the scene starts its dissolve earlier than 60% of the far plane.
- Bind the 6,352-byte Float32Array as a single uniform block at group 0, binding 0, remapping the declaration if necessary. Run `analyticHaze(color,uv,depth)` on linear scene RGBA after half storage, with a GL bottom-left pixel-center UV and normalized depth. The corresponding CPU call is `hazeCPU(u,color,uv,depth)`.
- Require a clear, above-water exterior, zero march and section strength, and no palm coverage on the scored sample. A negative alpha reports unsupported depth, dissolve or UV. Count unsupported samples explicitly. The two-row table cannot generate the dome or volumetric effects.
- Compare against the held-out native pre-bloom buffer from the same frame. Verify ownership, pre-haze color and depth before scoring the composite. Preserve alpha exactly and report all values beyond 1/1024 separately. The older surf frames start after haze and do not contain those geometry inputs.
