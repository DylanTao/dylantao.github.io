# What the bay draws twice

December 29, 2026 · [The cliff experiment](../2026-12-29-adaptive/SCENE.md) · [65 frame records](motion.json)

Look back at the house from the water. The ocean reflection renders almost as many triangles as the main image. Several meshes from the character inside the house still draw in the reflection. Start there before simplifying the visible cliff.

![The camera leaves the rocks, crosses the water and returns on the same route.](route.jpg)

## Where the draws went

The main camera moves from (7, −1, −22) to (14, 5, −53) and back, with a 45° vertical field of view. Each entry below is one frame. Triangle totals count repeated submissions, including depth and reflection work.

| Pass                                 |      Shore, frame 0 |     Bay, frame 32 |  Return, frame 64 |
| ------------------------------------ | ------------------: | ----------------: | ----------------: |
| Main camera, composer                | 836 draws · 936,620 | 1,485 · 1,819,653 |   946 · 1,263,031 |
| Main camera, second 960 × 600 target |       783 · 911,166 | 1,368 · 1,784,443 |   891 · 1,237,469 |
| Water reflection, 384 × 384          |     822 · 1,109,261 | 1,398 · 1,699,517 |   950 · 1,466,128 |
| Sun depth, 2048 × 2048               |       520 · 764,726 |     196 · 832,756 |     108 · 518,412 |
| All passes including auxiliary draws |   2,977 · 3,721,789 | 4,463 · 6,136,385 | 2,911 · 4,485,056 |

Across 65 frames, 259,339 calls submitted 344,987,534 triangles. Four character meshes among the twelve largest contributors accounted for 35,725,481 triangles. The largest single mesh, `shaped_adult_face002`, submitted 62,115 triangles to the reflection every frame. The two main cliff primitives contributed 23,806,636 triangles together. The numbers indicate repeated work. They do not establish how many pixels each object contributes or how long it takes on the GPU.

**Next test.** For distant views, compare a lower-detail character in the reflection alone against the current image while moving past the windows. Preserve cast shadows. Check the reflected silhouette, frame time and switching artifacts before considering an integrated change. The two main camera passes also warrant a closer look. Their similar counts alone do not imply they serve the same purpose.

## What stayed allocated

WebGL2 requested an estimated **266.04 MB** at the shore. This rose to **321.12 MB** by the bay and stayed there on return. The tracked peak was **323.17 MB**. One trip does not establish a leak.

- The first 29.36 MB increase matches one 2048² RGBA8 target and a 24-bit depth buffer. Frame 16 records a 1,125-call draw to the static sun shadow cache.
- Index and attribute buffer storage then rose by 25.72 MB. The Three.js count rose from 1,215 geometries to 1,445 as the scene loaded.
- The largest individual requests were three 960 × 600, four-sample RGBA16F renderbuffers. Each accounts for 18.432 MB, or 55.296 MB combined. The two 2048² RGBA8 textures together account for 33.55 MB. The 33 immutable sRGB textures total 50.23 MB including their mip chains.

The recorder counts each WebGL handle once in the scene context. Reallocations replace the old estimate, explicit deletes remove it, and sharing the same texture across materials adds nothing. Bytes use requested dimensions, sample counts and channel formats. Mutable textures count their base level only. The recorder retains handles until explicit deletion. Driver padding, resource eviction, implicit disposal, compression, shader binaries, canvas storage and host memory are outside this estimate. Physical GPU residency remains unknown.

## Repeat

Run `node artwork/concepts/coastal-home/2026-12-29-shore-cost/motion.cjs sweep` from the repository root with the corresponding site served at http://127.0.0.1:8080 and Playwright Chromium installed. In `.jekyll-cache/visual-qa/shore-cost/sweep`, the strip can be recreated with `magick.exe montage 0.png 16.png 32.png 48.png 64.png -tile 5x1 -geometry 300x188+2+2 route.jpg`.

The page runs the WebGL2 site on an RTX 3080 Ti via ANGLE D3D11. It uses standard quality, 960 × 600, fixed afternoon light and reduced ambient motion. The camera advances on every frame. The local scene controller carries browser-only measurement hooks. Draws are grouped by camera, depth material and target identity. The recorder verifies per-frame totals against Three.js. The synchronized draw times include instrumentation and readback, so use them only for diagnostics. Asset streaming may vary between runs. This trace covers the WebGL side of the comparison. Matched WebGPU passes and an Intel run remain open.
