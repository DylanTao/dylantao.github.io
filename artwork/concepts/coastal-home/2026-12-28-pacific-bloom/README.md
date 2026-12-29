# Light around the windows

December 28, 2026 · Y21 · Windows PC · local main at `90e9a6706`

Sirui asked whether WebGPU could make the 3D house faster while keeping the light. The [first trial](../2026-12-28-pacific-display/README.md) converted a finished view to display colours. Here I moved the boundary back to the moment just after the coastal haze. I kept WebGL on the site.

![At left, the WebGPU result at 3 pm and 7.40 pm. At right, the glow alone, brightened to show the pool lights in the upper row and a single warm light in the lower one.](coast.webp)

The evening picture surprised me. From sea level almost all the orange around the cliff was already there before the glow pass. Only one sample of the smaller image cleared its threshold. From above, in daylight, I counted 25. The right column uses the original WebGL glow buffer with its values raised for inspection. Both rows use the same curve.

## A fixed frame on each side

I saved the same linear half-float image for both programs in Chromium 145 on an RTX 3080 Ti. Each draw restores that image, picks the bright areas, blurs them at five sizes, blends their light back in and converts the result to display colours. The [WGSL shader](bloom.wgsl) uses the threshold, tint, radius and kernel weights from the site’s Three r164 UnrealBloomPass. The scene uses white tints. The shader needs the [display pass](../2026-12-28-pacific-display/display.wgsl) after it.

| View at 3840 × 2160 | WebGL median frame, ms | WebGPU median frame, ms | WebGPU pixels differing from the original |
| ------------------- | ---------------------: | ----------------------: | ----------------------------------------: |
| Afternoon           |          0.731 / 0.794 |           0.756 / 0.819 |                           86 of 8,294,400 |
| Dusk                |          0.725 / 0.769 |           0.713 / 0.688 |                          143 of 8,294,400 |

WebGL reproduced the original 4K frames exactly. Each WebGPU difference was one step in an eight-bit colour channel. Alpha matched for every pixel. The second run of each program repeated the first picture byte for byte.

[All eight runs](measure.csv) used a fresh browser for each run, in WebGL, WebGPU, WebGPU, WebGL order for each view. The median covers eleven groups of sixteen draws after two warm-up groups. Each group waits for a one-pixel readback. The first draw includes device setup, uploading the frame and preparing the shaders. WebGPU took 291 to 461 ms to start. WebGL took 170 to 354 ms. The small timing differences changed direction between views. These figures cover the isolated passes. They leave the cost of drawing the sea, sky and house unmeasured.

## The excluded pair

At 2560 × 1440 the dusk capture had no bright samples. The source used two samples per pixel and the replay began from their resolved colour. Even WebGL differed from the original by one step at 13 pixels, failing the exact replay check. I kept those files out of the table. The 4K view normally has multisampling off and passed that check.

The raw captures, trial code, comparison script and logs are on the PC at `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-pacific-bloom/`. The next comparison needs a moving view and the earlier stages of the renderer.
