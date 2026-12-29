# Can the view through glass reuse the house?

December 29, 2026 · [65-frame sweep](../2026-12-29-shore-cost/README.md) · [Recorded frames and counters](cost.json)

**Keep the stock draw for now.** The candidate cut about 30% of the bay’s draw calls by drawing the opaque objects once and keeping their depth. At the bay, median draw and sync took 35 ms instead of 45 ms. The images matched there and in the close-ups of the pool, coffee hopper and garden waterfall. The counterexample is a camera deliberately placed under the koi pond. Its view changed even when the colour texture used for refraction and the depth texture matched.

![Original, reuse and amplified differences at sites around the coast](pairs.webp)

## Which pass is this?

In the earlier sweep the anonymous 960 × 600 target received 1,368 submissions across the bay. The [contact shadow pass](../../../../assets/js/home-scene/realism.mjs) switches off outdoors. This probe enters the pinned Three.js renderer exactly where it obtains the camera's `transmissionRenderTarget`. It records the destination, opaque list length, transmitting objects and the counter difference around that pass. Water and glass sample its mipmaps for refraction. The separate sea reflection uses a different camera.

## What was tried

The stock path draws the opaque list to a four-sample transmission target, resolves colour, builds mipmaps, draws applicable double-sided back faces and resolves again. It then draws the opaque list again into the main image.

The trial directs that first draw into the main four-sample buffer, resolves colour to the existing transmission texture via WebGL 2 blit, and skips the second opaque list. It preserves mipmap builds and the back-face code. The main camera continues with the transmitting and transparent objects. The trial allocates no new scene buffers and leaves the original transmission allocation available for fallback. Diagnostic captures add separate scratch storage outside timing.

This is a Playwright-only source substitution specific to the vendored renderer. The comparison requires equal sizes, four samples on both targets, a regular multisample framebuffer and the same colour type. Double-sided back faces and the transmission clear now affect the main target. Even when a final image matches at one camera, drawing those faces into shared depth could change an overlap elsewhere. A larger rollout would need an explicit safety case or a fallback for those cases.

## Results

| View       |         Calls | Thousands of triangles |   Median ms |  p95 ms | HDR / depth changes | RGB pixels / max | Same-mode RGB pixels |
| ---------- | ------------: | ---------------------: | ----------: | ------: | ------------------: | ---------------: | -------------------: |
| bay        |   4447 → 3095 |            6159 → 4364 |     45 → 35 | 50 → 39 |               0 / 0 |            0 / 0 |                0 / 0 |
| shore      | 2865 → 1985.5 |            4279 → 3045 |     33 → 26 | 35 → 29 |               0 / 0 |            1 / 1 |                0 / 1 |
| mid        |   3864 → 2699 |            5631 → 3965 | 42.5 → 32.5 | 54 → 39 |               0 / 0 |            0 / 0 |                0 / 0 |
| pool       |    1163 → 935 |            3244 → 2470 |     19 → 18 | 28 → 24 |               0 / 0 |            0 / 0 |                0 / 0 |
| hopper     |     749 → 484 |            2648 → 1802 |   18.5 → 15 | 39 → 23 |               0 / 0 |            0 / 0 |                0 / 0 |
| rill       |     449 → 330 |            1966 → 1399 |   16.5 → 13 | 20 → 15 |               0 / 0 |            0 / 0 |              103 / 0 |
| pond       |     209 → 153 |              777 → 506 |      11 → 9 | 13 → 10 |               0 / 0 |            0 / 0 |                0 / 0 |
| underpond  |     151 → 105 |              558 → 336 |     11 → 10 | 11 → 12 |               0 / 0 |      576000 / 11 |                0 / 0 |
| bay-return |   4383 → 3031 |            5947 → 4153 |   46.5 → 37 | 59 → 61 |               0 / 0 |            0 / 0 |                0 / 0 |

A diagnostic camera bypasses the orbit floor for the hopper, waterfall, pond and underside only. Both variants see the same pose. The underside faces the reverse of a translucent sheet and is a stress case, not a visitor route. The other positions use the ordinary outdoor camera. A repeat at the bay reverses the comparison order.

The HDR counts compare raw 16-bit channels at mip level zero. Depth counts compare float bit patterns sampled from the resolved scene depth texture at the end of the frame. The final comparison counts pixels with any RGB difference and gives the maximum 8-bit channel change. The last column compares the two outer frames and the two inner frames in the same-mode controls. A fractional median draw count is the average of the middle two observations.

The times cover renderer reset through one synchronized pixel, including shadows and reflections when active. Eight warm-up frames precede six ABBA blocks of four frames. The bay return reverses the order. Four further draws collect the original and candidate plus same-mode controls without charging the PNG encoding, HDR and depth captures to the timing samples. The sheet scales each absolute RGB difference up 16 times before reducing the previews. The JSON has the raw metrics. Each timed row holds the reuse flag, milliseconds, calls and triangles.

## What limits reuse

In the bay, the first draw included 1352 opaque objects and 17 refracting entries. The renderer clear alpha was 0 before Three's adjustment. The two garden water sheets use alpha blending, double-sided rendering and no depth writes. The original renderer draws their reverse faces into the refraction target alone. Reuse can leave those contributions in the main colour as well.

The four untimed capture frames wrap each risky back-face draw in a WebGL 2 `ANY_SAMPLES_PASSED` query. The JSON records object, reuse flag and query result. Only the koi sheet under the pond returned a positive result. It did so in all four frames. The depth capture there read far depth throughout, and the entire 960 × 600 frame changed, up to 11 levels per channel. The camera sees the underside against a clear background, so this test also exposes the different transmission clear colour. It does not separate blending from that clear. Treat that as a diagnostic only. The result comes back later, and a previous frame cannot certify that the next camera sees the same surfaces. A blanket fallback for every listed translucent sheet would also disable the bay win. The follow-up below tests a conservative current-view exclusion before reuse.

This trial kept the existing transmission allocation and the normal second draw as the default outside the probe. It tests only Chromium on an RTX 3080 Ti with WebGL 2 and D3D11, 960 × 600, standard quality and the local clock held at 4:15 pm. Reduced motion and disabling temporal accumulation make paired frames easier to inspect. Each method has 12 timed samples per view. The p95 is the largest observation at this count. Local machine load and the selected avatar can differ across runs. Draw and synchronization times exclude most simulation and UI work and cannot predict visitor FPS.

## Repeat

Use matching site modules served at port 8080 and installed Playwright Chromium. No server or file in the site is modified by these scripts.

```powershell
$study = 'artwork/concepts/coastal-home/2026-12-29-contact-cost'
$env:OUT = Join-Path $env:TEMP ('coast-' + [guid]::NewGuid())
node "$study/compare.cjs"
node "$study/sheet.cjs"
```

## Follow-up · can a camera test protect the pond?

The second trial decides from this frame's camera and transmitting list. It keeps the original draw on incompatible targets and unknown double-sided blend states. It accepts the current opaque depth-writing states. For the two known garden sheets, whose shader changes normals only, it projects their actual triangles. Near-plane uncertainty, unsupported transforms or a potentially visible reverse or grazing triangle trigger the stock pass. It pads the frustum by two pixels and requires a front-facing altitude above ⅛ pixel. Query results check the decision afterward and never choose a path.

Both replays used all 12 timed opportunities in each of these four views. Each pair matched exactly in final RGB, refraction HDR and depth. Each cell gives median calls or synchronized milliseconds, stock → guarded. Compare within a run only. Actor and machine load also varied.

| View           | 4:15 pm calls |           ms | 9:30 am calls |        ms |
| -------------- | ------------: | -----------: | ------------: | --------: |
| Pool           |    1163 → 933 |  35.5 → 31.5 |  1155 → 925.5 | 20 → 17.5 |
| Coffee hopper  |     749 → 484 |  24.5 → 20.5 |     742 → 477 |   14 → 12 |
| Waterfall      |     449 → 330 |    30 → 26.5 |     456 → 337 |   14 → 13 |
| Elevated coast |   4294 → 2941 | 113.5 → 83.5 |   4298 → 2944 |   51 → 40 |

**Under the pond, 576,000 changed pixels became zero.** Both underside views produced positive queries with stock rendering and the guard correctly declined reuse in both runs. No queried rear fragments passed during reuse. The other eight views per replay all kept stock for their image comparisons. Some stock pairs differed by up to one level in at most 22 pixels, with variation in repeated controls too. Depth always matched.

The guard cannot certify occlusion by terrain. At the ordinary bay it costs us the earlier win. The first two requested morning frames there reused before the draw list grew. Subsequent frames fell back. Exclude this changing state from speed claims. The `guards` section of the JSON records timed counts and the actual capture decision separately.

**Keep this in the lab.** The test handles the demonstrated water failure. The different clear colour, other glass overlaps, material changes, moving camera transitions and other GPUs still need proof before adoption. Repeat with a fresh `OUT` for each invocation of `node "$study/compare.cjs" --guard` and `node "$study/compare.cjs" --guard --morning`.
