# The shadow under the chair

December 28, 2026 · W2 · Windows desktop · control `e4f9f4734`

The [room renderer](../../../../assets/js/home-scene/realism.mjs) estimates how much indirect light a corner receives, then smooths that estimate without blurring across a surface edge. Both steps produce one number per pixel. The [shaders](../../../../assets/js/home-scene/contact-occlusion.mjs) read only the red channel. The geometry pass still supplies the surface normals and 24-bit depth for both steps.

![The study at 4 pm and the lounge at 9 pm, with contact shadows under the furniture.](rooms.webp)

## The two shadow buffers at 4K

| Queried WebGL attachments at 1382 × 777 |  Original |  Revised |
| --------------------------------------- | --------: | -------: |
| Colour per pixel                        |   RGBA16F |     R16F |
| Depth per pixel                         |   24 bits |     None |
| Combined nominal storage                | 22.53 MiB | 4.10 MiB |

Both textures keep linear filtering. At this resolution the two passes together require **18.43 MiB less** attachment data. Driver allocation and frame time were outside this comparison. Without `EXT_color_buffer_float` the renderer keeps RGBA16F and still drops the two unused depth buffers.

## Checking the light

I compared two rooms in Chromium on an RTX 3080 Ti with the Photoreal look, standard quality, reduced motion and a fixed 3840 × 2160 drawing buffer. Early draws varied even with the original buffers. To separate that variation from the format change I held the world at one instant, ran one comparison after four draws and another after twelve with synchronized one-pixel readbacks. In each comparison I alternated original, revised, revised, original within the same animation frame. The original pair used the two RGBA16F targets with depth from the vendor pass. I checked each framebuffer’s attachments, then read every scene-depth, raw visibility and filtered visibility texel as float bits and every displayed RGBA byte. [All sixteen results](samples.csv) include the early variation. After four warmup draws all four study captures were identical. The lounge controls differed. After twelve warmup draws all four lounge captures were identical. The first study control differed from the second. In that longer run both revised captures matched the final original in both rooms, down to each displayed byte and each sampled float. This establishes matching images at the same settled state. It does not establish identical output between arbitrary successive frames.

The [native contact test](../../../../test/coastal-transport-rendering.test.mjs) rendered a block against a wall, sampled between texel centres and compared both visibility passes with the RGBA fallback. Chromium and WebKit both exercised R16F and the forced fallback. Both kept the scene depth texture.

Local scripts, captures, earlier trials and logs stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-contact-depth/`.
