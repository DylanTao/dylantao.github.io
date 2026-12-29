# Which buffers need depth?

December 28, 2026 · W2 · Windows desktop · control `1cc8688e8`

The haze needs the distance to the cliff. The glow around the pool lights needs the colour of the finished view. Three r164 also allocated a depth buffer for each of the eleven pictures it uses to find and spread that glow. Each receives just one full-screen triangle after a clear. I turned off depth allocation for those pictures in [the room renderer](../../../../assets/js/home-scene/realism.mjs). The scene and its depth texture stay intact.

![The afternoon coast from above the water, shown once because the two frames matched pixel for pixel](coast.webp)

## Looking at the actual attachments

I opened the exterior at 3 pm on June 21, with Photoreal, standard quality, fixed resolution, reduced motion and the lizard. The camera was 17.16 metres high with a 38° field of view. Two fresh Chromium 145 sessions on the RTX 3080 Ti drew 6,653,666 triangles apiece at 3840 × 2160. I read the WebGL framebuffer attachments after the glow pass in each session.

| Attachment                          |  Original | Revised |
| ----------------------------------- | --------: | ------: |
| Scratch targets with a depth buffer |        11 |       0 |
| Depth samples on those targets      | 7,597,920 |       0 |
| Depth texture on the scene target   |         1 |       1 |

The [target sizes and depth reads](targets.csv) include a 120 × 68 final level. Each removed sample held 24 bits, a total of 21.74 MiB of depth data. Device allocation can differ because of padding, compression and driver reuse. This check establishes the attachments removed. It leaves frame time and physical memory use open.

## Keeping the picture

The two live frames matched byte for byte at five points, from the linear light before the effect through the bright mask, glow, combined light and all 8,294,400 display pixels. The two versions also reproduced the original frame exactly on replay of the same saved half-float input. The [native rendering test](../../../../test/coastal-transport-rendering.test.mjs) checks a bright lamp against black, changes the size and sample count, and checks that the halo disappears with the effect off. Chromium and WebKit passed it. The original version failed on the first depth attachment.

Raw captures, the framebuffer probes, the replay script and the test logs stay under `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-bloom-depth/` on the desktop.
