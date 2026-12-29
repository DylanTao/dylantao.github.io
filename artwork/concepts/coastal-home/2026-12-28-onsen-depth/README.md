# What the steam reads

December 28, 2026 · W2 · Windows desktop · control `1e117c044`

Steam stops at the bather. The glass and pool surface split the steam into a near interval and a far one. The [two depth captures](../../../../assets/js/home-scene/volume-depth.mjs) give the renderer those distances in order. Each also carried four channels of colour that no later pass read. I kept one byte of colour per pixel for the framebuffer. Both depth textures keep their original precision.

![Afternoon steam around the bather, backlit across the pool. The four captures produced the same image.](basin.webp)

## The two attachments at 3840 × 2160

| On the GPU                      |    Before |     After |
| ------------------------------- | --------: | --------: |
| Colour per target pixel         |     RGBA8 |        R8 |
| Two colour attachments together | 63.28 MiB | 15.82 MiB |
| Opaque depth                    |   24 bits |   24 bits |
| Transmission depth              |   24 bits |   24 bits |

The attachment sizes come from queries to the two complete WebGL framebuffers. The change removes **47.46 MiB** of nominal colour data at this size. Physical allocation and frame time depend on the driver. The two captures still draw the same surfaces in the same order.

## Did the depth values change?

The RTX 3080 Ti drew the pool at 4 pm in Photoreal, with standard quality, reduced motion and a fixed 4K drawing buffer. In one isolated Chromium session I alternated the original and revised targets in the order original, revised, revised, original. I read the displayed RGBA pixels and fetched every texel from both depth textures, preserving the bit pattern of each sampled float. The [four sets of checksums](samples.csv) agree for all three images. The transmission texture contained 3,467,324 samples nearer than the far plane. The steam was visible and both depth textures were bound.

The native steam test in [desk-scene.spec.js](../../../../test/visual/desk-scene.spec.js) passed in Chromium and WebKit, covering extinction, clipping by an opaque wall and the nearest glass pane. A [resize test](../../../../test/volume-depth.test.mjs) checks the texture formats and the order of the two passes. A second lab pose landed behind a roof. I kept its matching readbacks in the archive and excluded it from the visual comparison.

Raw captures, readbacks, scripts and logs stay on the PC at `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-onsen-depth/`.
