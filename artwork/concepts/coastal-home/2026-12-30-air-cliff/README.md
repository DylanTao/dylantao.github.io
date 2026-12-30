# Air over the sandstone

The cliffs are seen from offshore, with two 20 cm steps to the right and a repeat at the last camera. Would two independent versions of the afternoon haze preserve the surface colors and their changes between frames?

The [first geometry trial](../2026-12-30-main-cliff/README.md) has eight material failures in the middle pose. The winning draw IDs agree. Its corrected replay supplies the fields below. The runner checks the original geometry and material limits before reporting a combined pass. It counts every pixel covered by either renderer, including any differences in coverage or ownership.

## Why the afternoon light matters

At 15:00 Pacific on June 21 the sun is high and there is no marine layer. The native shader uses its analytic branch. The [WebGPU version](../2026-12-30-air-analytic/README.md) needs only two rows of the sky-view table for these surfaces. At lower sun angles or in fog, the native renderer can instead march through a shadowed volume. This test cannot establish that case.

Two separate Chromium pages run in sequence. The first uses the site's unmodified Three.js `createAtmosphere` and `createHaze` from `assets/js/home-scene`. It regenerates all three atmospheric textures in WebGL, then draws the full haze pass with WebGL's own cliff albedo and floating-point depth. The second takes only WebGPU's independently drawn cliff albedo and depth, plus the atmospheric input computed on the CPU from the sun and weather. No WebGL color, depth or sky table enters WebGPU. The pages receive local files through intercepted requests without a live site.

Both inputs are rounded to half precision before haze. Both outputs are linear RGBA16F. Alpha carries the winning draw ID. The albedo is a controlled surface color. A separate comparison replaces it with three fixed tones in a repeating pixel sequence, retaining each renderer's own depth and draw IDs. This isolates the atmospheric calculation. The result still needs direct and reflected lighting, the other materials, the sea, plants, glass and the dome before it could replace a full pre-bloom frame. There are no timing or memory claims.

## 1280 × 720

| Pose        | Covered pixels | Different after haze | Different with fixed tones | Over 1/1024 in either comparison |
| ----------- | -------------: | -------------------: | -------------------------: | -------------------------------: |
| 0           |        735,316 |               36,223 |                    281,589 |                                0 |
| 1           |        736,322 |               36,239 |                    281,870 |                                0 |
| 2           |        737,289 |               36,256 |                    282,124 |                                0 |
| Repeat of 2 |        737,289 |               36,256 |                    282,124 |                                0 |

[All 2,208,927 covered pixels](720.json) across the three distinct poses stayed within 1/2048 linear RGB. No alpha changes or unsupported samples occurred. Skipping haze missed the 1/1024 bound on every covered pixel in both paths. The repeated final images were identical within each API.

[Frame changes](720-motion.json) compare the RGB difference between successive frames over the union of their silhouettes. The first step reached exactly 1/1024 in one or more channels and the second reached 1/2048. Neither exceeded the bound. Reusing the previous output would miss at least 649,554 pixels per step in the albedo comparison.

## 1920 × 1080

| Pose        | Covered pixels | Different after haze | Different with fixed tones | Over 1/1024 in either comparison |
| ----------- | -------------: | -------------------: | -------------------------: | -------------------------------: |
| 0           |      1,654,478 |               82,390 |                    633,618 |                                0 |
| 1           |      1,656,725 |               81,812 |                    634,905 |                                0 |
| 2           |      1,658,931 |               82,011 |                    635,052 |                                0 |
| Repeat of 2 |      1,658,931 |               82,011 |                    635,052 |                                0 |

The [larger capture](1080.json) added 4,970,134 covered samples across three poses. Its largest channel difference was also 1/2048, with no unsupported samples or alpha changes. Every covered pixel exceeded the limit when air was skipped. Both [frame changes](1080-motion.json) reached 1/1024 without exceeding it. Keeping a stale frame failed at least 1,482,367 samples on either step. Both paths reproduced the final pose exactly.

## Repeat

Use Node 24 and Chromium with WebGPU on the NVIDIA D3D11 path from the site root. First generate the raw fields using the [cliff capture](../2026-12-30-main-cliff/main-cliff.cjs) with the local preview on port 8080. Skip that step if you already have matching raw fields. All subsequent steps can run offline. The `--inputs` and `--check` commands and the motion check use only CPU.

```powershell
$study = 'artwork/concepts/coastal-home/2026-12-30-air-cliff'
$lab = Join-Path $env:TEMP ('cliff-air-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $lab
$env:CLIFF_WIDTH = '1280'
node "$study/../2026-12-30-main-cliff/main-cliff.cjs" "$lab/fields"
node "$study/air-cliff.mjs" "$lab/fields" "$lab/air" --inputs
node "$study/air-cliff.mjs" "$lab/fields" "$lab/air"
node "$study/air-cliff.mjs" "$lab/fields" "$lab/air" --check
node "$study/motion.mjs" "$lab/air"
```

Set `CLIFF_WIDTH` to 1920 for the second comparison. Use a fresh output location for each run. The runner retains hashes for each input, generated block, shader, loaded native source and output. It writes `score.json` before asserting failures. The raw half-float images stay outside the archive.
