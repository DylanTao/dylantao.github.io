# Eight sandstone draws through the final display

The [earlier offshore test](../2026-12-30-surf-post/README.md) fed both display pipelines a shared frame from WebGL. Here, each receives its own [lit cliff and atmospheric haze](../2026-12-30-lit-cliff/README.md#following-the-light-through-the-air). The cameras move 20 cm twice. The repeat holds the third pose.

![WebGL and WebGPU renderings of the same sandstone cutout beside a map marking pixels where their display values differ.](afternoon.webp)

The second pose at 1920 × 1080. The [plate](plate.py) draws both images on the same blue-gray matte. In the right panel each mark shows the largest RGB difference over a 3 × 3 source block. Counts use individual pixels before resizing.

## What changed

| Size                     | Pixels one step apart by pose | Pixels over one step | Peak error in frame changes | Repeat differences |
| ------------------------ | ----------------------------- | -------------------: | --------------------------: | -----------------: |
| [1280 × 720](720.json)   | 3,066 · 2,990 · 3,142         |                    0 |                           1 |                  0 |
| [1920 × 1080](1080.json) | 7,006 · 7,115 · 7,086         |                    0 |                           2 |                  0 |

A step is 1/255 in a display channel. The comparison covers every pixel. Across the six distinct views, 30,405 pixels differed by one step. Reusing a previous output would miss the limit on at least 396,997 pixels per move. The signed change in a channel can differ by two steps when the two endpoints differ by one step in opposite directions.

Each input stores the winning draw ID in alpha. The runner converts that channel to binary coverage before bloom. The additive bloom pass writes a weight even where the input is clear, taking the background alpha from 0 to 180 in both renderers. The test checks raw RGBA parity before carrying the original coverage through to the cutout. The saved cutout has alpha 255 on the rock and 0 elsewhere. RGB values are untouched. Both raw and final alpha agree across all pixels.

The highest measured rock luminance is 0.657, below the 1.6 bloom threshold. Bypassing bloom on the first pose left every RGB value unchanged. A **separate synthetic control** uses a bright disk with linear RGB (8, 6, 2) on a neutral field. Both pipelines reproduced that control identically. Bypassing bloom there moved 79,328 pixels at 720p and 121,462 pixels at 1080p beyond one step. The disk never enters a cliff frame.

This comparison uses eight isolated coast draws and captured lighting inputs on one NVIDIA desktop in Chromium. The house, sea, vegetation and full background remain outside the comparison. It measures color agreement at three poses. There is no frame-time or memory result.

## Repeat

Start with the raw lit atmospheric frames from [Following the light through the air](../2026-12-30-lit-cliff/README.md#following-the-light-through-the-air). Set `$air` to that external directory. The code checks the lighting record and input hashes. Use a new destination for each resolution. Run at the repository root with Node 24, Playwright Chromium, Python, Pillow and NumPy.

```powershell
$test = 'artwork/concepts/coastal-home/2026-12-30-rock-display'
$out = Join-Path $env:TEMP ('rock-display-' + [guid]::NewGuid())
node "$test/display.cjs" $out $air --inputs
node "$test/display.cjs" $out $air
node "$test/display.cjs" $out $air --check
python "$test/plate.py" $out "$out/afternoon.webp"
```

[display.cjs](display.cjs) applies the [small wrapper patch](replay.patch) to a private copy of the archived replay inside the external output folder. There is no checkout edit or live server. Both replay functions and their shader code stay intact. The [recipe](recipe.json) preserves the original 1440p capture's fragment source, exposure 1.05, shadow lift 0, five filter kernels and bloom parameters. Only the render target dimensions change, halving with the same rounding as Three.js. The WebGL and WebGPU passes run serially. The inputs and check modes are CPU only.

Frame indices 0–2 are real views, 3 is the repeat and 4 is the synthetic control. Files ending in `-gl` and `-gpu` are the unmodified display bytes in bottom-up order. Files ending in `-rgba` hold the cutouts. The large raw buffers stay external.
