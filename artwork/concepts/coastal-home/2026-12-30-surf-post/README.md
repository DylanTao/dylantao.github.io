# Three steps along the water

![The camera looks back toward the house from offshore.](offshore.webp)

This is the June afternoon view from outside the house. The sun catches the rail above the pool. Move the camera 20 cm to the right twice, advancing the water by a tenth of a second at each step. Draw the last pose twice. Which highlights survive the move?

The test starts with the half-float image after haze in the actual house. Both replays reconstruct the glow and the final display transform. One uses the original Three passes. The other uses the [bloom](../2026-12-28-pacific-bloom/bloom.wgsl) and [display](../2026-12-28-pacific-display/display.wgsl) shaders in WebGPU. Each replay updates the inputs on the same device. The original image, the pre-bloom and post-bloom colors and both replay outputs have separate hashes.

| Size                     | Pixels per frame | WebGL differences | WebGPU pixels one step away, by pose | Over one step | Alpha changes |
| ------------------------ | ---------------: | ----------------: | ------------------------------------ | ------------: | ------------: |
| [2560 × 1440](1440.json) |        3,686,400 |                 0 | 48, 57, 59, 59                       |             0 |             0 |
| [3840 × 2160](2160.json) |        8,294,400 |                 0 | 129, 154, 138, 138                   |             0 |             0 |

One step is 1/255 in an output channel. The difference between successive frames in WebGPU stayed within one step of the corresponding change on the site. Repeating the last pose changed zero pixels in either replay or the original. Skipping bloom in WebGPU missed the bound at 4,627 and 7,225 pixels in the first frame. Reusing the previous frame missed at least 2.5 million pixels at each step.

## What went wrong on the way

- At 350 ms the camera had stopped but the shadow map still covered the extra area needed for a pan. Its new fit changed 386,478 pixels on the next draw. I waited beyond the 600 ms settling interval and checked the view and shadow matrices. I also waited for both planting layers. An early 1440p capture showed bare hills.
- The shortest turn can finish a full revolution away from the requested angle. Feeding the settled angle back avoids a tiny difference in the view matrix.
- Moving the first image to the CPU before the last draw left 1,838 differences in one 4K repeat. The WebGL replay missed 37 pixels. The files do not establish the reason. Repeating just the composer skipped the controller's separate palm coverage pass. All 26,081 changed pixels fell in the crown. The final test requests another complete frame before transferring either image. The checks stayed exact.

These are three sampled poses with a fixed sun, reduced motion and the ocean advanced explicitly. The test uses Chromium on one NVIDIA desktop. It leaves the house, reflections, moving water and atmospheric haze in WebGL. An independent WebGPU scene, continuous motion, startup, frame time and memory remain open. The site keeps its current renderer.

## Repeat locally

Start the preview on port 8080. Run the [comparison](surf-post.cjs) at the repository root with an empty output location outside the checkout. Each run writes large raw images. Use the same resolution option for the offline score check.

```powershell
$test = 'artwork/concepts/coastal-home/2026-12-30-surf-post/surf-post.cjs'
$dest = Join-Path $env:TEMP ('surf-post-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $dest
node $test "$dest/1440" --1440p
node $test "$dest/1440" --1440p --check
node $test "$dest/2160"
node $test "$dest/2160" --check
```
