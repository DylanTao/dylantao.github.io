# The last pass over the Pacific

December 28, 2026 · Y21 · Local main, scene at `ee586ae14`

Could I change the way the browser draws the coast without losing the light in the rooms? I tried the last step first. The house still uses WebGL2 to draw the cliff, trees, glass, sea and sky. A [small WebGPU shader](display.wgsl) takes that light and turns it into colours for a display.

![Two views after the WebGPU display pass. Left, the afternoon view looking down at the pool and beach. Right, from sea level at dusk with the palm against the sky.](coast.webp)

The afternoon view gave me the white rock and the dark interior together. It left out the sky. I lowered the camera to 1.9 m and came back at 7:40 pm.

![The upper row shows WebGL, the lower row WebGPU. The same slivers of daylight, individual palm leaves and lamps behind glass remain visible.](detail.webp)

These are crops at the original 4K resolution. WebGL is above, WebGPU below. I can still see little steps along the palm leaves in both. Changing the last pass left those edges alone.

## The colour check

I saved one linear half-float image and its displayed result together for each view and size. Both programs read the same source bytes. The WebGL replay had to match the original. I would stop if any channel of a WebGPU pixel moved more than one step on a scale of 0 to 255. I checked the full frames before resizing or encoding the illustrations.

| View                   | Pixels in frame | Changed in WebGL | Changed in WebGPU | Largest change |
| ---------------------- | --------------: | ---------------: | ----------------: | -------------: |
| Afternoon, 2560 × 1440 |       3,686,400 |                0 |                38 |              1 |
| Afternoon, 3840 × 2160 |       8,294,400 |                0 |                93 |              1 |
| Dusk, 2560 × 1440      |       3,686,400 |                0 |                43 |              1 |
| Dusk, 3840 × 2160      |       8,294,400 |                0 |               131 |              1 |

The second run gave the same bytes for each program. Alpha stayed identical. The camera, lizard, time and resolution were held fixed within each comparison. The mirror was active. I kept the normal full-screen sampling of two samples at 1440p and none at 2160p. Both use the standard outdoor exposure of 1.05 with bloom. The indoor shadow lift and contact pass are off in this view.

The [site's output pass](../../../../assets/js/home-scene/realism.mjs) applies the ACES fit, the shadow lift and the sRGB curve. The WGSL version follows the shader chunks in [Three.js r164](../../../../assets/js/three.module.min.js) under the [Three.js MIT licence](../../../../assets/js/vendor/three-r164/LICENSE). It loads a texel at each pixel centre and writes the converted value to an ordinary RGBA8 texture.

## The cost of this step

I used Chromium 145.0.7632.6 on the Windows PC with the RTX 3080 Ti. The [sixteen runs](table.csv) each started in a fresh browser. The first draw includes getting the graphics device, allocating the targets, uploading the image, compiling the shader, drawing and reading one pixel. It excludes starting Chromium, fetching the files and loading Three.js. The first draw took 48.9–63.8 ms in WebGL and 157.2–314.7 ms in WebGPU.

| View             | WebGL ms per draw, two runs | WebGPU ms per draw, two runs |
| ---------------- | --------------------------: | ---------------------------: |
| Afternoon, 1440p |                0.047, 0.048 |                 0.094, 0.080 |
| Afternoon, 2160p |                0.108, 0.108 |                 0.111, 0.109 |
| Dusk, 1440p      |                0.050, 0.052 |                 0.094, 0.094 |
| Dusk, 2160p      |                0.102, 0.103 |                 0.117, 0.106 |

Each number is the median of eleven groups of 64 draws after two warm-up groups. I timed the browser from submission through a one-pixel read at the end of each group and divided by 64. These are elapsed times for repeating one pass on a still. They include the cost of talking to the driver. A whole moving scene would do different work between draws.

The shared image formats require 12 bytes per pixel for the two textures, about 42.2 MiB at 1440p and 94.9 MiB at 2160p. That calculation leaves out the driver, staging buffers and the house. Whole-scene memory still needs measuring.

I kept WebGL. This trial gave me a colour reference and no reason to switch. The next test needs geometry and light evaluated in WebGPU. The view still depends on the source-bound light field, sea reflection, materials, air and bloom rendered in WebGL.

## Repeat the comparison

Start the local Docker preview at port 8080. Run from the repository root on the same hardware. Choose an unused output directory. Each capture gets its own source image and reference. The full images, independent byte checks, pilot and logs from this run are in the local `2026-12-28-pacific-display` archive under `C:/dev/site-takeover-worktrees/tools/out/`.

```powershell
$env:OUT = ".jekyll-cache/visual-qa/pacific-display-repeat"
$scriptPath = "artwork/concepts/coastal-home/2026-12-28-pacific-display/display.cjs"
foreach ($view in "0", "1") {
  $env:HORIZON = $view
  foreach ($width in 2560, 3840) {
    node $scriptPath $width
    if ($LASTEXITCODE) { throw "Capture failed" }
    foreach ($run in "gl1", "gpu1", "gpu2", "gl2") {
      node $scriptPath $width $run
      if ($LASTEXITCODE) { throw "Replay failed" }
    }
  }
}
```
