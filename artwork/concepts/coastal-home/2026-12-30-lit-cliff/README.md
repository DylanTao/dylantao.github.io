# Where the sunlight stops

On December 30, 2026, I compared the eight sandstone draws visible from the sea. The [earlier proof](../2026-12-29-foundation-wgsl/README.md) shaded four foundation draws in a mirror. This one uses the main camera. It adds the two carved sections of the mainland, their material variants and the light falling on the intertidal ledges. Each pass draws 207,766 triangles.

![The two lit views and crops of the same cliff with and without shadows and weathering](shadows.webp)

## How much of the match comes from the shadow map?

At the first camera, 735,316 pixels belong to the cliff. I compared two WebGL captures with identical camera matrices, geometry, material uniforms, depth, albedo, normals, roughness, probe textures and sky reflection. The full scene wrote 2,777,389 texels into a 2048 × 2048 shadow map. With the empty map, 235,831 cliff pixels changed by more than 1/1024 in at least one linear RGB channel. A second control kept the lighting and removed the weathered color in WebGPU. That changed 718,269 pixels by the same measure.

> [!WARNING]
> **Discarded repeat.** The first isolation filter also excluded shadow casters. In the last two frames of that run, the camera stayed still but the captured shadow map went from empty to 2,671,289 written texels. The final WebGL images matched each other. The replays changed at 220,009 pixels, and 218,556 pixels in the last replay exceeded the error limit against WebGL. That run cannot establish lighting accuracy. Its hashes are in the `rejected` record in [lit.json](lit.json). The separate one-frame pilot supplied the verified empty map for the control above.

The corrected capture keeps the full scene’s shadow map unchanged throughout each isolated draw. It restores both renderer update flags afterward. The comparison checks three camera positions 20 cm apart and repeats the third at each resolution. The repeat has to match byte for byte within each renderer. The table counts each distinct view once.

| Drawing buffer | Cliff pixels across three views | Peak linear channel error | Pixels above 1/1024 | Different draw IDs |
| -------------- | ------------------------------: | ------------------------: | ------------------: | -----------------: |
| 1280 × 720     |                       2,208,927 |                0.00015107 |                   0 |                  0 |
| 1920 × 1080    |                       4,970,134 |                0.00015005 |                   0 |                  0 |

## What the replay computes

[lit-shadow.cjs](lit-shadow.cjs) uses the realistic afternoon look at 15:00 Pacific on June 21, 2026, with a fixed clock and reduced motion. It reads each selected WebGL draw’s linked uniforms, vertex streams and indices. The separate WebGPU page receives those inputs and five maps from the house. The replay computes material color, surface normals, roughness, shadow filtering, probe visibility, environment reflection, direct and indirect lighting, installation lights and fog. It receives no WebGL output pixels. WebGL and WebGPU both write linear RGB and a draw identifier to floating-point targets.

The comparison covers this camera path on NVIDIA Ampere under Chromium 145.0.7632.6. WebGL still supplies the shadow map, light probes and prefiltered sky. The other materials, water, postprocessing, performance and other devices need separate tests. This experiment leaves the public renderer unchanged.

The first 1920 × 1080 replay closed the browser page before recording a frame. A fresh process using the same text-encoded inputs closed too. I kept the native capture and served the textures and geometry as separate binary buffers through Playwright. The next replay completed all four frames. The exact cause of the closure remains unknown. The archived runner uses binary buffers at both resolutions and times out a replay after two minutes per pose.

## Check or rerun

Run `python verify.py` in this archive to check the saved counts, hashes, repeated frames and the discarded control. It needs only Python. To inspect raw output, run the commands below at the repository root with the site already on port 8080. Set `$study` to this archive and `$work` to a fresh external directory. The full check uses Node with Playwright Chromium, Python, NumPy and Pillow. Keep the large raw captures outside the checkout.

```powershell
New-Item -ItemType Directory -Path $work
$env:CLIFF_WIDTH = "1280"
node "$study/lit-shadow.cjs" "$work/empty" --pilot --empty
node "$study/lit-shadow.cjs" "$work/small"
$env:CLIFF_WIDTH = "1920"
node "$study/lit-shadow.cjs" "$work/large" --capture
node "$study/lit-shadow.cjs" "$work/large" --replay
node "$study/lit-shadow.cjs" "$work/small" --check
node "$study/lit-shadow.cjs" "$work/large" --check
python "$study/verify.py" --measure "$work/small" "$work/large" "$work/empty" "$work/measurements.json"
python "$study/sheet.py" "$work/small" "$work/empty" "$work/shadows.webp"
```

The `--capture` command stops at the native frame data. The `--replay` command reads those data in a fresh browser process. The `--empty` pilot repeats the original filtering mistake on purpose and rejects a nonempty map. The independent check verifies that all other inputs match before using that pilot. To audit the historical failure from retained raw data, pass the failed run directory as the last argument to `--measure`. The `--check` path recomputes errors from the raw buffers without starting a browser.

## Following the light through the air

I fed each renderer’s linear color into its own [atmosphere pass](../2026-12-30-air-cliff/README.md). The [720p](720-air.json) and [1080p](1080-air.json) records use the depth fields from the earlier [geometry comparison](../2026-12-30-main-cliff/README.md). The camera, geometry, depth and draw IDs have to agree before the test runs. The test also checks that the sun wrote to each shadow map and that the repeat reused the same map.

After haze, the largest difference was 1/2048 in a linear color channel at both sizes. The largest difference in the change between frames was 1/2048 at 720p and 1/1024 at 1080p. The repeats matched exactly. Those measurements cover the eight sandstone draws on a clear afternoon. They still use captured shadow, sky and indirect light inputs.

Set `$fields` to the corresponding raw geometry capture, `$light` to this study's matching lighting capture and `$air` to a new external output folder. Run these from the repository root.

```powershell
$run = "artwork/concepts/coastal-home/2026-12-30-air-cliff"
$env:CLIFF_LIGHT = $light
try {
  node "$run/air-cliff.mjs" $fields $air
  node "$run/air-cliff.mjs" $fields $air --check
  node "$run/motion.mjs" $air
} finally {
  Remove-Item Env:CLIFF_LIGHT
}
```
