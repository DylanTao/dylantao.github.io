# Performance notes

## December 30, 2026

[In the current WebGL view](../artwork/concepts/coastal-home/2026-12-30-native-width/README.md), three groups use 5,364,192 bytes of attached index arrays, down from 8,934,720. Index counts agree. The change takes place after Draco decoding. File sizes are unchanged.

[Dry sand and the wet margin](../artwork/concepts/coastal-home/2026-12-30-beach/README.md) share the 27,956 bytes of shoreline textures with the ocean. The mesh and uniform buffers account for 450,324 bytes. The previous unshaded geometry and camera used 221,372 bytes, so the increase is 228,952 bytes with the textures counted once. The camera now writes 1,536 bytes per pose for both sand materials together. All figures exclude driver overhead.

[The visible sky and hills](../artwork/concepts/coastal-home/2026-12-30-horizon/README.md) add 5,891,372 tracked bytes after setup and 288 bytes of writes per view. The estimated peak during setup is 14,976,572 bytes for this pass. These numbers cover its own resources and exclude the shared color and depth targets and driver allocations.

[The Pacific draw](../artwork/concepts/coastal-home/2026-12-30-waterline/README.md) adds a 51,200-triangle grid, 646,896 bytes of buffers and textures and 144 bytes per camera update. All twelve depth and visibility images match WebGL exactly. The dry and wet sand add a further 221,372 bytes. These costs exclude producing the shoreline textures and shading the water.

[Moving the camera from one set of inputs](../artwork/concepts/coastal-home/2026-12-30-flight/README.md) needs 8,768 bytes of writes per frame with a fixed sun and a locked shadow fit. The twelve cliff views match WebGL within one display step. These checks include an independent WebGL postprocessing pass. They do not measure an entire exterior.

[The isolated WebGPU view](../artwork/concepts/coastal-home/2026-12-30-coast-loop/README.md) has its own budget. It replays a small set of inputs without intermediate readbacks. At 1080p the warmed medians for the separate-input baseline and the compact path were 5.49 and 5.46 ms per offscreen frame. The measured storage reduction holds at both resolutions. A frame rate advantage remains unproven.

[The resting highlight](../artwork/concepts/looks/2026-12-30-quiet-controls/README.md) issued no writes in 120 stationary browser frames. Changing the level 100 times no longer caused 100 waveform measurements and 200 Play button mutations.

## October 31: lossless loading-drawing packing

The combined interior revision initially exceeded the unchanged first-view
4 MiB transfer check by 5,523 bytes. Version 4 of the loading drawings deflates
the existing varint stream before base64; the browser inflates it before the
unchanged geometry decoder, normally in the drawing worker. All eight streams
compare byte for byte with the freshly traced uncompressed drawings. Coordinates,
line weights, order and detail are retained. An index plus the largest room now
uses 60,954 gzipped bytes in the generator's report, and the complete first-view
asset check passes. This is a transfer reduction, not a measured startup or FPS win.

The reduced-motion page and worker paths also report their final draw even when
it arrives inside the ordinary 250 ms reporting interval. The original page-side
failure had a completed drawing with stale pending status; its failed trace is
retained beside the replacement checks. The [combined review](../artwork/coastal-home/reviews/interior-integration-2026-10-31/README.md)
records the exact producer, byte comparisons, browser states and remaining limits.

## Earlier measurement record

How fast the coastal home and the site are, what has been done about it, and what to try next. Written October 18, 2026 on main 94755609f (full screen, the gym tripod camera, skinned wildlife, renovation phases 2-3) and re-checked on main 049dba240 (the oak-and-marble kitchen and the living room's lantern; main 3c3b6852a, which changes only tests since, serves the same scene). The longer, record-ready entry with every citation lives in the graphics record (performance system), and the public write-up for visitors is `/projects/graphics-performance/` (Making the 3D home fast), a child of the Graphics Lab.

## How to measure

- `bin/measure_coastal_views.cjs`: per-view frame cost of the 3D home (the occupied study, the authored outside view, the 160 m coast with the hinterland and planting loaded, optionally a turned coast pose and full screen). It attributes every draw to a pass by viewport size (2048x2048 shadow map, 384x384 sea mirror, the canvas size for beauty and output, the contact pass's size for its prepass), times the whole frame with a GPU timer query, and records process CPU time, so a busy GPU process shows even when the page is idle. `COASTAL_VIEWS_AB=HEAD` compares the committed scene files with the working tree in ABBA order, a fresh browser per run; `COASTAL_VIEWS_EXTRA` adds working-tree variants with URL flags; `COASTAL_VIEWS_TOGGLES` resamples a view with one pass removed.
- `bin/compare_coastal_stills.cjs`: pixel parity for changes that must not change a still (reduced motion, seeded randomness, fixed routine time), base, work, work, base. The base-vs-base pair is the control.
- `bin/profile_coastal_startup.cjs`: the cold-start timeline (program warmup, model transfers, long tasks).
- `bin/measure_coastal_startup.cjs` records 3D startup at 1440 × 900 or in phone emulation (`--device phone`, with `--throttle 4` for CPU throttling), loading stages, programs linked before ready, long tasks and idle frame intervals. `clickToReadyMs` runs from the click event to the ready attribute. `wallMs` includes the automation and its polling interval. Use Chromium with `--warm` and no avatar or module overrides to reopen a profile with its HTTP cache enabled. Inspect both sessions in the JSON from `--out`. Check `httpCache` and the request transfer sizes. WebKit and intercepted visits report `routing` and do not establish HTTP cache reuse. [The two clocks and three requests](../artwork/concepts/coastal-home/2026-12-26-first-request/README.md#which-clock-and-which-cache) show why this matters.
- `bin/coastal_shader_census.cjs`: `dump` saves every program the home links, with its full sources; `bench` compiles each one alone in a fresh browser and times it, optionally beside edited variants of its source, which is how the shares of compile time below were measured.
- `bin/measure_coastal_flicker.cjs`: frame-to-frame change while the view zooms, orbits, pans or walks with the world paused (mean change, acceleration, A-B-A flips, pops), with the scene's static shadow redraws and resolution changes over each recording.
- Run them from PowerShell against a no-watch server (`bundle exec jekyll serve --port 4136 --baseurl /al-folio --no-watch`); `COASTAL_VIEWS_URL` / `COASTAL_STILLS_URL` point at it. The A/B tools serve changed modules themselves, so the server need not be rebuilt between variants.

For the pages themselves (everything before the 3D home opens), from December 10, 2026. These run on any machine with Node and Playwright's Chromium, against a folder built the way the deploy builds it (`JEKYLL_ENV=production bundle exec jekyll build`, then `npx purgecss -c purgecss.config.js`). They serve that folder themselves and block analytics hosts, so no visit reaches the live site or the visitor counts:

- `bin/measure_first_seconds.cjs`: the first seconds of each kind of page as numbers and as a sheet of pictures, one every 100 ms: first paint, largest paint, layout shift, time blocked by long tasks, when the page stops changing, blank frames, late fonts, and what was fetched by when. It slows the processor (`--cpu=6`) and the connection (`--down=10 --latency=40`), draws with the machine's GPU, with none, or through SwiftShader (`--gpu`), and `--swap` answers one path with another file to time a variant without a rebuild. `--open3d` times the 3D home from the click to ready.
- `bin/find_layout_jumps.cjs`: every layout shift on a page with the element that moved, how far, and which element changed size just before; also the top bar's height against the page's top padding before and after the load.
- `bin/measure_css_coverage.cjs`: how much of each stylesheet a page uses, and which families of rules.
- `bin/compare_site_builds.cjs`: two built folders photographed page by page and compared pixel by pixel, with the first folder photographed twice as the control. For a change that must not move a pixel.
- `bin/subset_inter.py` and `bin/compare_font_drawing.cjs`: cut the text font to the characters the pages use, and prove that the cut file draws them exactly as the whole file does.
- `bin/count_one_off_values.cjs`: colours, type sizes, corners, timings and spacings written by hand in `_sass/` where a shared name exists, worst files first.
- `bin/pages_like_server.cjs` serves a built folder as GitHub Pages does (HTTP/2, gzip, `max-age=600`). `bin/site_probe_lib.cjs` holds what the tools share, with tests.

Three cautions for these page tools. Software drawing (`--gpu=software`, the flags `--use-angle=swiftshader --enable-unsafe-swiftshader`) adds seconds to every first paint by itself, because the page's own layers then go through an emulated GPU: read such a run beside one with the machine's GPU, and never as "a slow laptop". The slowed processor is a factor of the machine in use, so name the machine with every number. The emulated connection shares its bandwidth between requests and knows no HTTP/2 priorities, so a file that competes with the stylesheet (a preloaded font) costs the first paint more here than it would behind a real CDN.

This laptop is shared: other agents' servers and browsers use about half the CPU and sometimes the same integrated GPU, which stretches frame intervals without any page work (a 0.9 s gap with an idle page is GPU contention, not script). Compare only interleaved runs, report medians with their range, and prefer draw counts, script time per frame and pixel parity over frame rates.

## Where the frame goes, and what it costs now

Measured October 18 on main 94755609f against the same tree with this work, three interleaved pairs, 1440x1000 at DPR 1 (a 545x461 canvas), median of the runs' medians with the range. "Script" is the time inside the scene's frame callback.

| View                   | Script per frame                        | Draws per frame | Shadow-map draws | Program switches | Frame interval |
| ---------------------- | --------------------------------------- | --------------- | ---------------- | ---------------- | -------------- |
| Study (occupied room)  | 20.2 (19.2-20.6) to 15.3 (14.1-21.9) ms | 541 to 311      | 268 to 38        | 96 to 52         | 16.7 ms both   |
| Outside, authored 48 m | 89.8 (84.1-91.6) to 56.9 (52.1-67.0) ms | 1,554 to 1,292  | 353 to 91        | 579 to 173       | 100 to 67 ms   |
| Coast at 160 m         | 86.9 (79.6-97.6) to 50.7 (49.7-53.8) ms | 1,694 to 1,371  | 404 to 91        | 605 to 176       | 100 to 50 ms   |

An earlier pair of runs on a quieter machine gave the same picture (study 20.5 to 12.7 ms, outside 83.6 to 43.9 ms, coast 82.5 to 47.5 ms), and so did two pairs after the rebase onto main 049dba240:

| View (main 049dba240)  | Script per frame                          | Draws per frame | Shadow-map draws | Program switches | Frame interval |
| ---------------------- | ----------------------------------------- | --------------- | ---------------- | ---------------- | -------------- |
| Study (occupied room)  | 17.6 (16.7-18.6) to 10.2 (9.6-10.8) ms    | 548 to 315      | 269 to 36        | 98 to 53         | 16.7 ms both   |
| Outside, authored 48 m | 69.3 (68.2-70.5) to 48.8 (42.3-55.4) ms   | 1,576 to 1,293  | 364 to 83        | 580 to 174       | 67 to 50 ms    |
| Coast at 160 m         | 101.8 (95.3-108.2) to 49.1 (47.4-50.9) ms | 1,713 to 1,400  | 406 to 91        | 606 to 177       | 108 to 50 ms   |

The outside frame still spends most of its time in three's per-draw path: about 800 draws for the beauty pass plus three's transmission copy (the onsen water and the coffee hopper glass make three redraw every opaque object into a full-size target), about 400 for the sea mirror, and each draw still refreshes its own material. Startup to the first composed frame (12-19 s on this laptop, dominated by compiling about 70 shader programs) did not change.

Full screen at 2560x1440 and DPR 1.5 asked main for a 3840x2160 drawing buffer: 4.4 fps in the study and 2.7 fps outside (333 ms of script, 355 ms of GPU per frame). With the budget the buffer is 1642x923 (the adaptive step kept one 0.85 step and undid two unhelpful ones): 11.9 and 6.1 fps, with the composer's passes at the canvas size.

The site's pages, live, Lighthouse desktop, median of three: the homepage scores 61 with a 1.85 s LCP (the portrait), 903 ms of total blocking time (826 ms of it `paper-research-field.js` mounting its WebGL field at load) and 1.8 MB; DesignWeaver scores 80 with a 1.69 s LCP and a 0.17 layout shift (the whole article moves once). Both pages carry 500 KB of Inter variable fonts, about 210 KB of Font Awesome webfonts, and three render-blocking stylesheets (Google's Material Icons, `main.css`, the Font Awesome CDN). GitHub Pages serves every file with `max-age=600` and gzip only.

## What changed (October 18)

| Change                         | Module                                              | What it does                                                                                                                        |
| ------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Flat vector-array uniforms     | `static-light-field.mjs`, `light-installations.mjs` | Three r164 re-flattened every `Vector3[]` uniform on each material switch; it was the largest single cost of an outside frame.      |
| Program-grouped opaque draws   | `draw-order.mjs`                                    | Groups opaque draws by shader program (about 580 program switches per outside frame became 173).                                    |
| Two-stage shadow cache         | `shadow-cache.mjs`                                  | Static casters drawn once into a cached map, copied each frame with `blitFramebuffer`; only moving casters drawn over it.           |
| Shared Draco pool              | `model-loader.mjs`                                  | Up to four decoder workers for the whole page instead of one per loader (2.0-2.7x faster decoding in isolation); forgets failures.  |
| Pixel budget, adaptive density | `resolution.mjs`                                    | Caps the drawing buffer at 2.1 MP (full screen asks for up to 8 MP) and adapts large buffers to frame time; composer stays in step. |

Still frames: matched deterministic stills with every change but the draw grouping are identical in the study and outside and differ by at most 2/255 in 0.5 % of pixels at 160 m; the draw grouping adds exact-depth-tie pixels (39 outside with a maximum channel delta of 40, 6 in the study, 4 at 160 m). Live shadow maps matched a full redraw to the texel in 7 of 8 checks and by all but one texel in the eighth. The budget leaves the ordinary canvas's size untouched. The draw grouping's tie pixels are shown in [the October 18 evidence](evidence/performance-2026-10-18/README.md); `?draw-order=material` restores three's order if any of them matters. Comparison flags (session URL): `?shadow-cache=0`, `?draw-order=material`, `?resolution=fixed`. `getSceneEvidence()` reports `shadowCache` and `resolution`, and in the lab (`?scene-lab=1`) `labScene.verifyShadowCache()` compares the next frame's cached shadow map with a full redraw.

Tried and set aside: a GPU-occlusion gate for three's transmission copy (correct, but its padded probes always saw the onsen water or the hopper glass through slats and glass, so it never engaged), the sea mirror without interiors (13 of 108 coast stills changed), adaptive density on the ordinary canvas (draw-bound, so fewer pixels only blur), a 60 fps cap (a smoothness decision).

## Rules for later work

- Store any array-of-vectors uniform as a flat `Float32Array`.
- New moving shadow casters need no registration: the shadow cache notices matrix, geometry and material changes. A caster animated only in its vertex shader must carry a `customDepthMaterial` (as the swaying planting does), or its shadow will be cached in place.
- Keep the renderer's pixel ratio fixed after creation; change the drawing buffer through `resolution.mjs`, which moves the renderer and the composer together.
- Before claiming a pixel-identical change, run `bin/compare_coastal_stills.cjs` and check its control pair; hold back a change that reorders asynchronous loading (`COASTAL_STILLS_HOLD`), or the reduced-motion wildlife race shows up as a difference.
- Time a new shader's cold compile, not only its frame cost: ANGLE's Direct3D compiler unrolls constant-bound loops and inlines every call. The footer sea's first shader compiled in 1.9 s against 0.6 s for the water it replaced; uniform loop bounds, short integer hashes and a strip texture in place of an eighteen-branch shoreline brought it level (`footer-coast/water.mjs`, October 18).

## WebGPU

**December 30, PC.** [Three additional surfaces](../artwork/concepts/coastal-home/2026-12-30-stone-set/README.md) complete the cliff group at 208,103 triangles. Both resolutions agreed on every winning object. After independent lighting, haze and the display pass, 41,995 of 7,179,061 samples differed by one step. None differed by more. Reusing the same camera capture for geometry and lighting removes a browser launch per size and keeps the CPU transforms identical.

**December 30, PC.** [Independent lighting on the same sandstone](../artwork/concepts/coastal-home/2026-12-30-sun-source/README.md) replaces all five borrowed textures. [The sun](../artwork/concepts/coastal-home/2026-12-30-sun-depth/README.md) matches both shadow resolutions exactly. [The reflected sky](../artwork/concepts/coastal-home/2026-12-30-sun-sky/README.md) stays within 1/1024 across all 532,992 used texels. [The indoor probes](../artwork/concepts/coastal-home/2026-12-30-sun-probes/README.md) match byte for byte. With those inputs, the number of pixels differing by one display step increased from 30,405 to 43,104. No pixel differed by more than one. Scene preparation, all remaining surfaces and a continuous render loop still need measurement before changing the visitor renderer.

**December 30, PC.** [The lit rock](../artwork/concepts/coastal-home/2026-12-30-lit-cliff/README.md) passes from independent shading through [display output](../artwork/concepts/coastal-home/2026-12-30-rock-display/README.md) in three poses at 720p and 1080p. Of 7,179,061 covered samples, 30,405 changed by one display step and none changed by more. The peak difference between frame changes was two steps at 1080p. Repeating the final frame produced identical pixels. Geometry, weathering and surface shading run on WebGPU, with the shadow, sky and probe data captured from WebGL. The comparison crosses process boundaries to measure each pass. Its running time cannot tell us which renderer is faster.

**December 30, PC.** The [offshore view](../artwork/concepts/coastal-home/2026-12-30-main-cliff/README.md) now starts with 207,766 sandstone triangles. A fused multiply-add prevented a jump between two texture axes where a face lay at 45°. At 1280 × 720 and 1920 × 1080 every draw ID and depth value matched WebGL in three poses and a repeat. The [sky calculation](../artwork/concepts/coastal-home/2026-12-30-air-analytic/README.md) supplies two rows of sky radiance to the [haze pass](../artwork/concepts/coastal-home/2026-12-30-air-cliff/README.md). Over 7,179,061 covered pixels the maximum linear color difference was 1/2048. The change between frames differed by at most 1/1024. This compares isolated surfaces with controlled colors. A timing comparison needs a complete lit scene.

**December 30, PC.** [Three steps along the water](../artwork/concepts/coastal-home/2026-12-30-surf-post/README.md) carries the post-haze image through bloom and the final display transform for three distinct poses and a repeated draw. At 2560 × 1440 and 3840 × 2160 the original WebGL replay is exact. WebGPU differed by at most one byte per channel with identical alpha. The input still depends on WebGL. A full comparison of startup, memory and frame time needs independent inputs in both pipelines.

**December 29, PC.** [Depth and moving reflections together](../artwork/concepts/coastal-home/2026-12-29-mirror-on-water/README.md) took a warm median of 1.263 ms in WebGL2 and 1.256 ms in WebGPU on the RTX 3080 Ti. The first draw including setup and control textures took 71.55 and 333.5 ms respectively. With the same captured reflection colors, two differences in the depth map changed 44 water samples by more than 2 of 255 at 720p in WebGPU. [Following the triangles](../artwork/concepts/coastal-home/2026-12-29-mirror-on-water/EDGES.md) puts one on the cliff edge and one at the clip plane. Keep WebGL2 while testing the reflected materials. These measurements exclude the main view.

**December 29, PC.** [The light under the cliff](../artwork/concepts/coastal-home/2026-12-29-reflected/README.md) replays 25 real mirror captures. At 720p with one readback per eight draws, the median time per draw ranged from 0.113 to 0.125 ms in WebGL2 and 0.456 to 0.488 ms in WebGPU. One frame missed the coverage check. Millimeter rounding changed the reflected image in both APIs. Keep full precision. The timings exclude scene capture.

Rechecked against official documentation on October 26: [WebGPURenderer](https://threejs.org/docs/pages/WebGPURenderer.html) supports WebGPU with a WebGL 2 fallback. Its existence is not a performance measurement for this scene. The earlier blanket recommendation against it, version/status claims and issue-based speed comparison are withdrawn; none was re-measured on this PC.

This site still ships three r164, custom GLSL materials and EffectComposer passes. Three's [Material documentation](https://threejs.org/docs/pages/Material.html#onBeforeCompile) explicitly limits `onBeforeCompile` to WebGLRenderer and recommends NodeMaterial/TSL for WebGPURenderer. A useful trial therefore requires a real material and postprocessing port, including the source-bound light field, reflections and contact lighting. First port one representative outside view in isolation; compare matched 2K/4K stills, startup, frame costs and memory on both backends before replacing the visitor renderer. Batching the many static draws remains a separate, measurable hypothesis on either API.

**December 28, PC.** [The sandstone under two lights](../artwork/concepts/coastal-home/2026-12-28-cliff-light/README.md) compared the same 128,518 triangles in isolation. At 4K, WebGL took 0.175 to 0.181 ms per draw and WebGPU took 0.234 to 0.241 ms. First draw also favoured WebGL. The image comparison exposed a [fold in the north cliff](../artwork/concepts/coastal-home/2026-12-28-cliff-end/README.md) that was visible in two live orbits. Keep WebGL for visitors. A whole view still needs measurements with water, the house, compositing and memory included.

**December 28, PC.** [The last pass over the Pacific](../artwork/concepts/coastal-home/2026-12-28-pacific-display/README.md) ports the exterior display curve to WGSL in a local experiment. Across two views at 2560 × 1440 and 3840 × 2160, the WebGL replay reproduced every channel of the current site. The WebGPU result differed by one step at 38 to 131 pixels per frame. The first draw including device acquisition took 48.9–63.8 ms in WebGL and 157.2–314.7 ms in WebGPU. Repeated draws of the final pass took under 0.12 ms each by the median of each run. This leaves the cost of the materials, light field, reflections, remaining passes and full working set unanswered. The site keeps WebGL2.

**December 28, PC.** [Light around the windows](../artwork/concepts/coastal-home/2026-12-28-pacific-bloom/README.md) moves the comparison back to the half-float buffer after the haze. Both paths reset that buffer from a captured frame for each iteration. The fixture measures the reset, five scales of glow and display together. It excludes the house, water, lighting and haze. The comparison at 1440p failed the exact WebGL replay check. Only the 4K views qualify.

**December 29, PC.** [Across the bay and back](../artwork/concepts/coastal-home/2026-12-29-shore-cost/README.md) gives the WebGL2 baseline for a moving camera. Requested storage rose from 266.04 to 321.12 MB as the static shadow map and more of the house loaded. Peak requested storage was 323.17 MB. The camera returned to the rocks with the house still loaded. This measures allocations by handle and format. Actual VRAM residency and the matching WebGPU pass remain open.

**December 29, PC.** [The moving Pacific](../artwork/concepts/coastal-home/2026-12-29-wave-port/README.md) isolates 51,200 triangles, ten swells and twelve ripples. On the RTX 3080 Ti, the 4K medians were 0.86 to 0.96 ms for WebGL2 and 1.14 to 1.18 ms for WebGPU, reversing API order. Those figures include a readback per eight frames. Reusing one grid cell for noise lookup and interpolation cut the largest channel difference from 146 to 5. Across [three complete views](../artwork/concepts/coastal-home/2026-12-29-wave-port/FULL-SCENE.md), only 13 pixels repeatedly moved by more than two levels. Keep the visitor renderer unchanged. The port still needs the house, underwater floor, lighting and reflections together before comparing memory.

**December 29, PC.** [The second view through glass](../artwork/concepts/coastal-home/2026-12-29-contact-cost/README.md) isolates Three’s transmission pass. Reusing the opaque image saved 1,352 calls in the bay but changed every pixel below the pond. Checking for visible translucent back faces brought both underside comparisons back to zero differences. Four of twelve viewpoints could consistently reuse the first draw, with 31.5% fewer submissions above the coast. The ordinary bay still needs the original pass. Keep the change in the experiment while the background, moving glass and other devices remain untested.

### How much geometry to draw

The [cliff comparison](../artwork/concepts/coastal-home/2026-12-29-adaptive/README.md) tests two projected error thresholds, curved refinement, Gaussian disks and two hybrids. The best distant mesh used 62,462 of 110,598 triangles. Near the rocks, frustum culling alone reproduced the source exactly with 40,137 triangles. Refining visible patches preserved nearly all the detail of a uniformly refined cliff at 30% of its submitted triangles. Neither result predicts the cost of a whole frame.

In the [complete scene](../artwork/concepts/coastal-home/2026-12-29-adaptive/SCENE.md) near the shore, cutting 145,082 triangle submissions left 2,910 draw calls and the same visible image. None of the three camera and style pairs showed a speed gain. Keep the shipping geometry until a change improves the time as well as the count.

## Sampling the palm at 4K

**December 28, PC.** In [A palm against the evening sky](../artwork/concepts/coastal-home/2026-12-28-palm-fronds/README.md), the 4K scene uses a 1536 × 1536 half-float colour and depth target for the distant crown alone. A 512 × 512 area of the air pass resolves it. The full-screen single-sample path reserves 27 MiB when checking high-tier headroom and counts it in the live estimate while allocated. Returning to 1280 × 800 or leaving full screen released the target in Chromium. The coast uses its original shader during the translucent reveal, in rain and through the house. The frozen reference and movement comparisons measure edge quality. The trial left whole-scene timing within the observed spread on the RTX 3080 Ti.

## October 18 hypotheses (history; current results below)

1. Share identical materials between meshes, so grouped draws skip three's material refresh. The October 26 PC attempt failed still parity and was withdrawn; inspect per-draw receiver state before trying again (details below).
2. A non-transmissive stand-in for the small hopper glass and the distant onsen water, which would remove three's transmission copy outside (a look change of a few dozen pixels; needs Sirui).
3. A lighter sea mirror: no interiors, or every other frame while the camera is still (needs Sirui).
4. BatchedMesh for the hinterland's and planting's static pieces (identity instance matrices, transforms baked).
5. Meshopt as a post-process for faster decoding (3.4-7.5x here, but 1-46 % more bytes after gzip).
6. Minify the ES modules (jekyll-terser skips `.mjs`): 3D modules 330 to 201 KB gzipped, the rest 110 to 72 KB.
7. A content-hashed Service Worker cache, since GitHub Pages re-sends every model after each deploy.

The graphics record's performance entry has the measurements behind each item and the verified sources.

## October 23: complete arrival and reusable static lighting

The first reveal now waits for all six base interior rooms, 17 default furniture placements, their embedded textures, composed steam, lighting and the view's shader programs. The earlier first frame contained only one room and unfinished indirect lighting; subsequent work could stall the visible scene. Exterior planting, hinterland and deliberate fine-detail upgrades remain lazy. Dining task light now follows both actual pendant positions, with meal and kitchen-visit illumination, and two bounded washers light the new entrance.

`bin/bake_coastal_static_light.cjs` reuses the actual runtime to trace fixed diffuse transport once. The generated 403,489-byte JSON field replaces a roughly 10–11.6 second per-visitor bake in these captures with a 1.3 ms restore. It preserves live sky and practical relighting; roundtrip tests compare sampled irradiance exactly. Its source signature covers the normalized manifest, model bytes, collector/material sources and geometry-producing Three/GLTF/Draco dependencies. A separate response digest, strict shape/range checks and an LF attribute protect restoration. Stale or invalid data falls back to the runtime bake. New geometry requires regeneration, not a hand-edited signature.

The same seeded native Chromium host at 390×844, DPR 3 and touch reached the new complete first frame in 22.95 seconds with the cache, versus 33.37 seconds without it. The ready observer saw six rooms, all 17 default placements and completed lighting; there were no later interior model requests. The cached sample observed about 30 fps in full screen at 740,610 pixels and two MSAA samples. This is phone viewport emulation on the host GPU, with a single before/after pair, not a physical-phone benchmark or a general FPS improvement claim. The old incomplete-frame baseline returned sooner; that is a different readiness contract. Reduced motion settled with no further frames. A baseline full-screen capture stalled once and was stopped rather than retried.

Compact coarse-touch screens now begin full screen with a 1.5× density cap and a 1.8 MP ceiling. Moving frames may probe lower densities down to a bounded floor, including buffers below 1 MP; an unhelpful probe reverts. Desktop and embedded profiles retain their previous pixel budgets. The phone sample reverted a probe when it did not help, which demonstrates the guard rather than a speed gain. Native GPU programs still warm up in batches with nonblocking completion where supported, as recommended by [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#prefer_khr_parallel_shader_compile); the static transport cache does not bypass driver compilation.

Walking excludes 180,289 soft-plant triangles from collision while retaining 4,020 trunk triangles; those plants still draw normally. This removes leaf/grass barriers and field-building work, without claiming a measured frame-rate change. The real cedar barrier across the rear doorway was removed in Blender instead of weakening wall collision. [The checkpoint](evidence/coastal-arrival-2026-10-23/README.md) records return-route, browser and rendering evidence.

## October 24: what the arrival waited on, and what changed

Sirui's report: the 3D home lagged and took long to load on his Intel Arc laptop, a 4K desktop and an iPhone, and flickered while zooming and walking. Measurements were made on the Intel Arc laptop (ANGLE on Direct3D 11) in headless Chromium 145 at 1440x900 and DPR 1, with a cold profile and no lab flag, timed from the 3D click to `sceneState === "ready"`. Three other agents shared the machine, keeping 8-12 of its 22 logical cores busy, so every comparison below is a median of interleaved runs.

### Baseline (main a7c8534e5)

| Arrival | Coast | Room stage | Lighting stage | First-frame stage | Ready  |
| ------- | ----- | ---------- | -------------- | ----------------- | ------ |
| Cold    | 1.5 s | 12.6 s     | 24.3 s         | 5.3 s             | 46.4 s |
| Warm    | 1.0 s | 11.5 s     | 16.9 s         | 5.2 s             | 36.1 s |

The room stage was the rooms, the avatar and the walking body's compiles. The lighting stage was the light-cache restore plus each bathroom mirror's whole-scene `compileAsync`. The first-frame stage was the batched warmup and the first draw. A second visit on the same profile saved only network time and some compiles: the GPU program cache is not what the arrival waits on. Other runs that day ranged from 32 s on a quieter machine to 61 s.

A Chrome trace with the `gpu.angle` category settled where the time went. ANGLE's Direct3D compiler (`D3DCompile`, FXC) used 503 s of CPU across 341 calls during a 63 s arrival. Fragment shaders took 129 ms at the median, 7.6 s at the 90th percentile and 25 s at most; the eight slowest (three sandstone, three plaster, the onsen's caustic stone and the marble) took 15-25 s each, so the slowest shader alone set a floor whatever the parallelism. Of 169 pixel compiles, 32 repeated identical HLSL. They were legitimate vertex variants (skinning, morph targets, instancing, wind sway), which ANGLE compiles once per program. The GPU process's main thread was busy for 26 s, mostly compositing, and was not a bottleneck. The camera-field worker spent 43 s re-running full-grid classifications. Compiling each program alone, then again with one part of its shader removed, attributed the cost:

| Part of a lit program                                 | Share of its FXC time |
| ----------------------------------------------------- | --------------------- |
| Static light field (static-light-field.mjs)           | 25-53 %               |
| Eight unrolled warm-practical point lights (three.js) | 20-28 %               |
| Light installations (light-installations.mjs)         | 12-23 %               |
| Light well (light-well.mjs), PCF-soft sun shadow      | 5-10 % each           |
| Procedural stone noise (realism.mjs)                  | 4-11 s per stone kind |

The first view draws 74 of about 124 programs, about 63 % of the isolated compile cost. The walking body's head-cut variants (eight programs, about 30 s) are drawn only in Walk.

### What changed

| Commit    | Change                                                                                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 8e9f92a58 | The camera field voxelizes as models arrive and classifies once, when the rooms are in.                                                                |
| 75be6307a | The light cache is fetched, checked and parsed right after the manifest; only a failed check or a request that stalls for 20 s falls back to the bake. |
| 9671276d0 | The ten room models download right after the manifest, at low priority, behind the house and coast.                                                    |
| 4dfd7c06e | The house, coast, desk and companion programs start compiling while the rooms download; the mirrors' compile runs after the batched warmup.            |
| 83c2a311a | The walking body's head-cut variants compile after the first frame.                                                                                    |
| 8df284b16 | Meshes exported without vertex colour draw with white, so painted and unpainted copies of a surface share one program (123 to 120 programs).           |
| 229d4e12e | Sandstone, plaster, marble and travertine loop their noise octaves under a uniform count instead of unrolling three per call site.                     |

The first five took ready from a median of 48.2 s (42.5, 48.9, 48.2) to 33.7 s (33.7, 34.5, 33.6) under heavy load, and from 40.2 and 35.8 s to 34.0 and 34.5 s on a quieter machine. The old arrival degraded with load; the new one held 33.6-34.5 s in every run. The light-cache fix matters most on a busy or slow device. Fetched after the rooms under compile load, the cache missed its 8 s budget in two of three runs of an intermediate version, and the fallback bake took ready to 55-72 s.

The last two took ready from a median of 41.4 s (46.4, 41.4, 38.9) to 39.1 s (54.8, 39.1, 36.4), with 116-122 programs at ready instead of 128-129; the arrival avatar is random, and the slow 54.8 s run stalled in parsing under a load spike. Isolated compile of the eleven heaviest stone programs fell from 92.2 to 73.0 s, the cliff sandstone from 17.5 to 9.7 s. Drawn full screen at 1440x900, the looped marble also ran faster on the GPU (9.4 to 8.1 ms and 9.6 to 8.4 ms per draw, 100 interleaved rounds in each order).

Stills (`bin/compare_coastal_stills.cjs`) are identical in the study for every change. Outside, merging the colour variants flips 4 exact-depth-tie pixels on a coplanar arch-frame edge, because merged programs regroup the opaque draws (identical under `?draw-order=material`), and the noise loop moves 12 isolated distant sandstone pixels by 1/255. The remaining exterior differences are the reduced-motion wildlife race, which also differs base to base.

### Measured non-wins

- `#pragma optimize(off)` and `#pragma debug(on)`: ANGLE ignores both; FXC time was unchanged.
- Uniform loop bounds for the light-installation and light-well loops: no change in FXC time.
- Branchless rewrites of the static light field's octahedral wrap and border remap: no reliable change, and one marble program compiled three times slower.
- Binding the light well only to meshes whose bounds reach the bath: it split program families that span the bath box (chalk limestone, brass, cut stone, porcelain, olive leaf), which cancelled the merges.
- Playwright WebKit on Windows: no first frame after 70 minutes, with its GPU process compiling serially on ANGLE/Direct3D 11 (3,200 s of CPU). It is not a proxy for iOS, whose WebKit compiles through Metal; only an actual iPhone can measure that.

### Flicker and lag while the view moves

Three things changed the whole picture while the view moved:

- Outside, the sun's shadow square was refitted on every frame. Its half-width followed the zoom in 1 m steps and its centre followed the orbit target or the walker, so shadow texels changed size or position from frame to frame and shadow edges shimmered. Every change of the light's matrix also redrew the static shadow cache, about 260 casters on the coast.
- In full screen, the resolution governor changed the drawing buffer during a drag (three to six changes in one 7 s orbit, down to a factor of 0.35), and the detail level followed the adapted buffer, so a density step could also reallocate MSAA, the shadow map and the mirror target mid-drag.
- Furniture below 1.5 px of projected radius was culled without hysteresis, so a zoom resting near that size blinked distant pieces.

| Commit    | Change                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 28266ea98 | Adaptive resolution and the detail level hold while the camera has moved in the last 0.6 s; the frames seen meanwhile decide once the view rests. Detail follows the buffer before adaptation.                                                                                                                |
| a63d4fac9 | While the coast view moves, the shadow square's half-width moves along a ladder of nine sizes from 12 to 120 m, with one step of hysteresis and an 8 % margin, and its centre holds until the focus has drifted by that margin (1 m around a walker). 0.6 s after the view rests it returns to the exact fit. |
| 234bdcaa3 | A culled furniture piece returns only at 1.35 times the threshold.                                                                                                                                                                                                                                            |
| 0f9d1b1e6 | A paused or reduced-motion coast view that stops moving draws one more frame after the rest, so the exact fit always returns; without it a still's shadows depended on the path the camera took.                                                                                                              |

Driving the lab camera from inside the page on every animation frame, with the world paused, counted the static shadow redraws over 4 s of motion and 1.5 s of rest (two interleaved pairs; frames came 60-200 ms apart under this load):

| Motion over 4 s                   | Before                       | After                        |
| --------------------------------- | ---------------------------- | ---------------------------- |
| Zoom out and back in, 48 to 106 m | 21 of 25 and 34 of 35 frames | 9 of 30 and 10 of 31 frames  |
| Pan 20 m                          | 37 of 37 and 59 of 59 frames | 13 of 46 and 16 of 65 frames |
| Orbit 1.2 rad around the target   | 2 of 32 and 2 of 49 frames   | 3 of 39 and 4 of 24 frames   |

**December 30, PC.** [After the turn](../artwork/concepts/coastal-home/2026-12-30-orbit-shadow/README.md) addresses the extra change below. Turning around an unchanged focus keeps an already fitted shadow square while its coverage is sufficient. The last motion frame and the rest frame matched exactly in the test. Panning, walking, forced fits and a zoom to a different size retain their existing margins.

An orbit around a fixed target moved neither the square's centre nor its size before, so it rarely redrew; entering and leaving the stepped fit now adds one or two redraws to it. The full-screen resolution hold is covered by its unit test; in the browser, one Playwright drag pair went from six resolution changes (down to a factor of 0.36) to one after the drag, and a lab-driven pair never adapted in either version because background compiles kept restarting the governor's window, so that part is not separately confirmed.

Checked and left alone: furniture levels of detail already switch with 12 % hysteresis (`detail-levels.mjs`); semantic zoom changes view only after a further 0.32 push past the limit and forgets a partial push after 0.7 s; the haze march's jitter is a fixed screen pattern and the contact pass has no random term, so neither changes between frames of a still view. The bathroom mirrors re-capture at most 15 times a second while the camera moves, and at once after a jump. Capturing every moving frame removed the mirror's stepping, but that bound is a tested contract (`test/interior-reflections.test.mjs`) and the change would add a room render to every moving frame in the two bathroom views, so it was dropped.

Stills: with all four changes the study, outside and 160 m stills match base exactly in three of four captures; the fourth differs only in the reduced-motion wildlife (gulls and sea lions), the race that also separates base captures. Under this load the frames of a scripted interaction came 100-800 ms apart, so the frame-image metrics were dominated by real motion between frames and moved within run-to-run noise; the redraw counts carry the result. Playwright's own mouse and wheel events stalled for more than 0.6 s under the same load, which the scene correctly takes as rests, so the counts from those runs vary (a zoom took 8-30 redraws against 20-21) and are not the measure. Frame-time effects were not measured here: on a quiet machine or Sirui's hardware, `?perf=1` shows them.

### Quality tiers and the `?perf=1` readout

Sirui asked for detail that follows the device: more on a 4K desktop with a strong GPU, less on a phone, without lag or crashes. `quality.mjs` defines three tiers that change what the home costs, never what it shows: every tier draws the same house, coast, people and animals with the same shader programs. No tier setting is part of a program's key, so a tier change compiles nothing (118-120 programs at every tier).

| Setting                                  | Low                                                  | Standard (as before)                          | High                                          |
| ---------------------------------------- | ---------------------------------------------------- | --------------------------------------------- | --------------------------------------------- |
| Page embed: pixel budget, density cap    | 1.2 MP, 1.25                                         | 2.1 MP, 1.5                                   | 4.2 MP, 2                                     |
| Full screen: budget, density, floor      | 1.8 MP, 1.25, 0.6                                    | 8.3 MP, 2, 0.35 (1.8 MP, 1.5, 0.6 on a phone) | 8.3 MP, 2, 0.5                                |
| MSAA ceiling                             | 2                                                    | 4                                             | 4                                             |
| Sun shadow map                           | 1024                                                 | 2048, 4096 in large full screen               | 4096 where the GPU allows 8192 textures       |
| Contact pass, sea mirror                 | half, two thirds                                     | 480 px, 384 px in the embed                   | 1.5 times                                     |
| Bathroom mirrors                         | 128                                                  | 256 (128 on a phone)                          | 512                                           |
| Haze march                               | two thirds of the steps, one resolution step coarser | 24 steps outside, 18 inside                   | 1.25 times the steps, half resolution at most |
| Texture filtering, embed and full screen | 1, 4                                                 | 1, 8                                          | 8, 16                                         |
| Furniture detail reach and bytes         | 0.8 times                                            | as authored                                   | 1.4 times                                     |

How a tier is chosen:

- A phone (coarse pointer, short side under 768 px), a GPU without 8192-pixel textures or a device reporting 2 GB of memory or less starts at low; everything else starts at standard. `?quality=low|standard|high` pins a tier.
- High is offered only where the GPU allows 8192-pixel textures, the device does not report less than 8 GB, and the high tier's render targets at the screen's own full-screen size fit a 1.28 GB estimate. A standard device earns it after 90 frames at rest with a 75th-percentile interval of 19 ms or less and a median GPU time of 6 ms or less (one frame in eight is timed). Without a GPU timer it needs a median under 15 ms, so 60 Hz pacing alone never qualifies.
- 90 frames with a 75th-percentile interval over 40 ms demote one tier, but only while the page's own script takes less than 60 % of the frame: frames bound by script would not get faster with fewer pixels. The laptop's coast view (about 49 ms of script in a 50-67 ms frame) therefore stays where it is. A demotion is final for the session.
- Nothing switches while the camera moves or background shaders compile.
- A lost WebGL context stores a cap one tier lower in sessionStorage, so switching to 3D again restarts lower.
- Automation (`navigator.webdriver`) draws standard and holds it, as it holds the cinematic layer still, unless the URL asks with `?quality=auto` or a tier. Visual tests are unchanged.

**December 30, PC.** [The second buffer](../artwork/concepts/coastal-home/2026-12-30-air-target/README.md) now carries only the color of the atmosphere over the scene. This saves 11.22 MiB of attachment payload in the embedded view and 87.89 MiB at 2560 × 1440 on the tested GPU. The estimate budgets four bytes for a depth sample. High quality and the optional palm pass keep their previous admission checks. The following figures describe the earlier two-buffer setup.

Render-target memory estimated by `targetMemory()` (the composer, three's transmission target, bloom, contact, haze, the shadow map and its cache copy, both mirrors; an estimate for budgeting, not a driver measurement):

| View                                       | Low    | Standard | High        |
| ------------------------------------------ | ------ | -------- | ----------- |
| Laptop embed, 1000x480 CSS at DPR 1.5      | 115 MB | 258 MB   | 457 MB      |
| 4K desktop embed, DPR 2                    | 115 MB | 258 MB   | 604 MB      |
| 4K desktop full screen, 1920x1080 at DPR 2 | 251 MB | 1,166 MB | 1,193 MB    |
| Phone full screen, 390x844 at DPR 3        | 84 MB  | 164 MB   | not offered |

Measured on the shared laptop (headless Chromium on ANGLE/Direct3D 11, 1440x900 at DPR 1, cold profiles, heavy load from other agents):

- Each pinned tier applied its settings with no errors and no new programs (118-121 programs in every run). Low drew MSAA 2, a 1024 shadow map, a 240 px contact pass, 257 px sea and 128 px bathroom mirrors and 16 haze steps outside. High drew a 4096 shadow map, a 720 px contact pass, 576 px sea and 512 px bathroom mirrors and 8x filtering (16x in full screen). Estimated targets at the 544x460 embed: 50, 113 and 313 MB.
- Time to ready, pinned and interleaved: standard 37.5 and 46.7 s, high 51.1 and 43.9 s, a difference inside the run-to-run spread. Switching a resting standard view to high in the lab drew the next frame 0.65-0.85 s after the switch and the one after it 0.57-0.6 s later, against a usual 83 ms here: one hitch while the larger shadow map, mirrors and targets are allocated and drawn, once per session.
- Unpinned, one standard session demoted to low after about 20 s of 33 ms median and 50 ms 75th-percentile frames with 20 ms of script (other agents' browsers shared the GPU); it then held 17 ms frames. Another, at 117 ms medians, did not demote within 20 s.
- In phone emulation (390x844 at DPR 3, touch) an unpinned session started low (a 437x440 buffer, 43 MB); under automation it holds standard.
- Stills of the standard tier against main: the study and the 160 m coast are identical; outside, 37 pixels at the foot of the frame move by 1/255 between captures of the same version too. They track whether a capture lands within 0.6 s of the last camera move, before the rest refit from the October 24 motion work, not the tiers.

Not verified: a real phone, the 4K desktop, promotion to high (this machine never had 6 ms of GPU headroom) and recovery after an actual context loss (only the stored cap is exercised by its code path).

`?perf=1` adds a three-line readout over the scene's top-left corner, below the full-screen bar when that shows: ready time (or the loading stage), tier, frame p50 and p95, GPU time per frame where a timer exists, buffer size and density factor, MSAA, shadow map, programs, draws, estimated target memory and the view. Its copy button puts the whole summary, with the GPU's name, cores and pixel ratio, on the clipboard as JSON (or shows it to select when the clipboard is refused), so a phone can report its numbers. `getSceneEvidence().quality` reports the tier, its settings and history, the memory estimate and the cost of the last switch; in the lab, `setQualityTier(tier)` switches at once.

## October 26 PC: arrival baseline and retained optimization attempts

The [portable startup review](../artwork/coastal-home/reviews/startup-and-frame-2026-10-26/README.md) records the full cold/warm host measurements, mobile Lighthouse settings, original arrival avatars, source readback and the retained walking-spike triplet. Chromium desktop reached ready in 12.705 s cold and 8.398 s warm; CPU ×4 phone emulation took 18.504 s and 17.387 s. Windows WebKit phone emulation took 17.986 s cold and 19.183 s warm. These are observations with different arrival avatars, not causal cold/warm comparisons or physical-iPhone results. The final WebKit prime/warm pair had a coordinated quiet host window. All visits restored the cache and reported no runtime errors. The 10 s / 15 s targets remain open.

Sirui subsequently supplied a [physical-iPhone reading](../artwork/coastal-home/reviews/startup-and-frame-2026-10-26/physical-iphone-user-baseline.json): 16.673 s to ready, 35/44 ms frame p50/p95 over 120 samples, low tier, a 487×440 drawing buffer and 128 programs in overview. It was captured October 27 UTC. The phone's model name, exact deployed-module receipt and controlled lighting/background conditions were not recorded. This is a useful field baseline, not a controlled comparison or evidence that the 15 s target has been met.

The initial mobile Lighthouse diagnostic on the uncompressed local transport scored 49 for performance, 100 for accessibility and 100 for best practices: FCP 11.204 s, LCP 12.929 s, TBT 300 ms and CLS 0.02614. Its result does not stand in for the deployed CDN. The flicker recording found zero zoom spikes and seven walking spikes with no resolution changes; the saved frames show a ceiling/wall appearing during the walk. Synchronized camera/roof state is still needed to attribute that transition. Readback changes capture timing, so its intervals are not clean FPS measurements.

Further frame experiments were withdrawn. Their sources, matched controls and raw runs remain in `.jekyll-cache/visual-qa/finish-todos-2026-10-26/`:

| Attempt                                                            | Observed result and decision                                                                                                                                                                                                      |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exact Float32 uniform-upload reuse                                 | No useful FPS gain in the interleaved native 2K run; withdrawn.                                                                                                                                                                   |
| Uniform bounds for the large GLSL field loops                      | About 6–8% slower in the pinned-avatar ABBA run; withdrawn.                                                                                                                                                                       |
| Specialize receivers wholly outside the static-light region        | Only a small/noisy difference; outside same-version captures were themselves unstable. Withdrawn. An earlier mismatched-avatar pair was invalidated and rerun with explicit avatar pinning.                                       |
| Batch geometry for the contact normal pass                         | Changed 20,839 exact study pixels even after fixing the batch's visibility ownership, and added about 29 MB of geometry buffers; withdrawn. The 853 × 480 pass with roughly 677 draws was the sea mirror, not the normal prepass. |
| Stationary sea mirror at 15 Hz, with full refresh on motion/stills | Removed about 14% of submitted outside draws but moved outside FPS only from 18.4/17.9 to 18.8/18.0 in the quiet pinned-avatar ABBA run. Withdrawn; the small gain did not justify the temporal compromise.                       |

The new probe pins the same actual arrival avatar and fixed date across comparisons; a source rewrite fails closed if that selector changes. Compiled-module still comparisons also bind the raw modules, exact minifier recipe and served bytes. Study pairs matched exactly, while some outside/coast captures changed between repeats of the same version; global exact parity is not claimed from those samples. Keep investigating per-draw receiver state and exact-depth ownership before static sharing or batching. The current wide view remains expensive; no WebGPU backend or broad frame-rate improvement is being claimed.

One further startup attempt skipped per-mirror compilation after the common frame warmup. It removed 117.4 ms of direct preparation work in an exploratory trace, but the second bathroom then linked two extra programs during its visit. Reflection captures use a different visible-light set. The attempt was withdrawn and the original preparation retained; `module-delivery-2026-10-26/bathroom-warmup/` keeps the actual baseline/candidate counts. A faster readiness number that merely moves compilation to a later room is not a finish.

## October 26 PC: preserve full-screen detail and measure the remaining cost

Sirui saw a soft 2K scene on the desktop. The visible preview identified an RTX 3080 Ti through ANGLE/Direct3D 11, had permanently demoted to low and was drawing 1880x957 into a 2560x1303 CSS viewport. Its earlier decision used 50 ms wall-frame intervals and 16 ms of submission work. Later wall gaps exceeded 500 ms despite a reported GPU pass of 10-22 ms. Those scopes do not identify the cause of the gaps; they do show that wall pacing alone is insufficient evidence for an irreversible quality loss.

The repair requests the high-performance GPU, keeps desktop full-screen adaptation above 0.8 linear density, and restores the budgeted native buffer when animation is paused or reduced motion is selected. Compact touch retains its separate memory budget and 0.6 floor. The quality governor now checks available GPU timing before demoting, tests whether a reduction actually improves the next settled window by 15%, restores an unhelpful reduction and permits recovery after sustained headroom and a longer cooldown. High retains its memory guard. Geometry, animals and room content remain present at every tier. These are fidelity and recovery changes, not a claim of faster rendering.

Native Chromium captured an interleaved 2K ABBA and one 4K pair, with complete assets, native animation scheduling and fixed routine time. The baseline is `8f13a4646`; only controller/quality/resolution differ. Both work 2K runs retained a 2560x1440 drawing buffer; one baseline ended at 1536x864 and retained that softened still. Both 4K runs drew 3840x2160 (1920x1080 CSS at DPR 2). All six runs had no page or console errors.

| Outside view                  | Moving frame p50 | Callback submission p50 | Timed GPU pass median | Draws       |
| ----------------------------- | ---------------- | ----------------------- | --------------------- | ----------- |
| 2K baseline A, adapted to 0.6 | 64 ms            | 53 ms                   | 62.2 ms               | 2110        |
| 2K work A / B, native         | 80 / 78 ms       | 68 / 65 ms              | 68.5 / 65.8 ms        | 2117 / 2107 |
| 2K baseline B, native         | 80 ms            | 68 ms                   | 64.9 ms               | 2116        |
| 4K baseline / work, native    | 121 / 127 ms     | 111 / 113 ms            | 108.4 / 104.7 ms      | 2112 / 2122 |

The wide view is still expensive on this PC. Restoring detail has not solved its frame cost. The callback can wait in the WebGL driver, and the elapsed GPU query covers haze/composer, excluding earlier reflection calls; neither number is a pure CPU/GPU utilization measurement. No 60 fps, real-phone or context-loss recovery claim follows. Raw source-routed captures and receipts remain in `.jekyll-cache/visual-qa/pc-fidelity-2026-10-26/quality/`; the portable review retains source hashes and selected unscaled comparisons.

**Material reuse attempt, withdrawn.** Static opaque finishes were shared only within one loaded model and original material, preserving receiver packs and separate animated/transmissive finishes. The broad wood/stone/metal version changed 100,186 study pixels, with a 53/255 maximum channel delta, while same-version controls matched. Restricting reuse to wood/metal still changed 28,850 exact pixels (21/255 maximum), although none crossed pixelmatch's perceptual threshold. The latter is not exact parity. Both runtime changes were reverted before publication; no performance win is claimed. Recipes, sources, test and ABBA stills are retained under `material-sharing-attempt1/`, `material-sharing-attempt2/`, `material-parity/` and `material-parity-v2/` in the same ignored review directory. Next inspect per-draw receiver/uniform state and exact-depth ownership before any sharing or static batching; the cause is not yet established.

## October 28 PC: complete arrival and current frame cost

The [new measured checkpoint](../artwork/coastal-home/reviews/startup-and-frame-2026-10-28/README.md) retains complete production startup, high-quality 2K/4K attribution, scripted flicker and Lighthouse reports. With worker builds/renders held, observed cold/warm ready times are 12.311/8.763 s on desktop, 18.313/17.610 s in CPU x4 phone emulation, and 18.959/18.681 s in Windows WebKit phone emulation. All restore the cache without runtime errors. Arrival identities differ; these single observations do not establish a causal speedup or physical-phone result. The 10 s / 15 s targets remain open.

High quality at fixed full-screen resolution retains all scene content. Outside measures 15.6 fps at 2560 x 1440 and 9.3 fps at 3840 x 2160 on this RTX 3080 Ti. The existing attribution harness pins South Park and seeds UUID/random order; shader/material/geometry settings stay intact. The two short samples expose the remaining cost rather than meeting a smoothness target. The scripted zoom and walk have zero detected spikes and no resolution changes, while the moving full-screen study orbit still has 11 detected spikes. Its motion metric does not by itself isolate a shader defect. Lighthouse 13.5.0 scores the initial 2D homepage at 55 performance / 100 accessibility / 100 best practices; it is not a 3D startup score.

The complete request tally exposed an uncompressed P model: 848,688 raw bytes, 420,393 at normalized gzip level 9. The [retained-source compression review](../artwork/coastal-home/reviews/pip-compression-2026-10-28/README.md) preserves all 27 meshes and 35,504 triangles, actual decoded position/normal error and paired native 4K pixels. The final delivery is 139,108 raw bytes / 101,144 gzip bytes; only an unused exported UV attribute is omitted. Native UVs and editable source remain. The startup/frame measurements above explicitly bind the preceding 173,432-byte compressed delivery, whose positions, normals and materials are identical; they are not relabelled as measurements of a later build.

The actual standard-tier lunch arrival on the final qualified build requests 178 scene/module/model resources and totals 4,164,443 normalized gzip bytes against the 4,194,304-byte cap. It includes actual tableware, the day's plated dish, the index and contact validation fetches. The earlier 1:20 pm capture was the reading slot and is not meal evidence. Holding this measured request family fixed, substituting the largest delivered avatar and largest LOD1 dish bounds it at 4,184,287 bytes. This conditional bound leaves little room; remeasure after geometry, metadata, module or menu changes. It is not a universal bound for every quality tier or later exploration.

**Subsequent combined checkpoint:** after supported laundry and shader-lifetime/material-retirement changes, the actual standard lunch request family is 180 resources and 4,128,228 normalized gzip bytes (Simpsons), with zero page errors. Replacing only its avatar and dish with the largest delivered alternatives bounds that same family at 4,188,014 bytes, leaving 6,290 bytes below 4 MiB. [The retained readback](../artwork/coastal-home/reviews/pip-compression-2026-10-28/README.md) includes per-response hashes. Native still/live public avatar-replacement controls now report zero invalid-program warnings; the live control records 625 cached-shadow frames. These are correctness/byte checks, not new latency or FPS measurements. [Lifetime evidence](../artwork/coastal-home/reviews/program-lifetime-2026-10-28/README.md).

The subsequent weather-only refresh adds nine normalized gzip bytes to that same request family, leaving 6,281 bytes in its conditional largest-avatar/dish bound. [The exact cohort substitution](../artwork/coastal-home/reviews/ci-observations-2026-10-28/rebased-weather-byte-bound.json) uses the original Node producer and binds both compiled module bodies. It is not a newly measured arrival.

A [bounded transmission-footprint attempt](../artwork/coastal-home/reviews/transmission-footprint-2026-10-28/README.md) investigates the duplicated main-scene work without reducing resolution, samples, glass or complete beauty. Water-only padded support is about 29% at native 2K/4K, but the curved hopper's normal-derived roughness prevents certification of a smaller general capture. The sampled diagnostic LOD does not establish a safe universal bound. No crop, material change or FPS gain is admitted; the next hypothesis is a tighter bound around clipped hopper primitives and their raster helper quads, retaining full-frame fallback.

## October 28 release qualification and open targets

The complete source/export checkpoint and generated coffee are published. The [release receipt](../artwork/coastal-home/reviews/pc-finish-2026-10-28/release-receipt.json) records the final CI and deployed-byte status. The eight current bedroom/pool checks pass on native GPU and qualified Mesa; the separate full-scene loss/retry and moving/visibility checks are retained. Software journey sampling is disclosed as 1 Hz, with 4 Hz native and a separate dense 249-phase four-human contact audit. Neither controlled-clock suite is a latency or frame-rate measurement.

The measured 12.311 s desktop, 18.313 s CPU-throttled phone and 18.959 s Windows WebKit cold arrivals remain above the targets. Wide-view 2K/4K cost, a controlled finished-build physical-iPhone comparison and high-tier promotion remain open. The rejected transmission bound is evidence for the next geometric investigation, not an optimization claim. The public performance overlay remains the field-reading path.

## October 29 late-model mirror repair

The [native wide-view investigation](../artwork/coastal-home/reviews/wide-view-runtime-2026-10-28/README.md) found one bounded defect: late garden water could miss the sea mirror's periodic transmission-exclusion list. Model preparation now invalidates that list before its next capture. In 14 native 2K first-entry captures, mirror draws fall from 1,450 to 744; CPU submission median falls from 19.90 to 10.25 ms and GPU elapsed median from 20.58 to 9.66 ms. The timer includes driver dispatch idle time. Both versions reach 744 draws after the old list catches up. Main-scene water remains transmissive; final 2K/4K PNGs match exactly. This repairs first entry, rather than establishing a moving-scene FPS improvement.

Material reuse with exact receiver packs produced no useful gain. Conservative box refinement proved no additional eligible outside draws. Two contiguous-buffer batching variants retained exact native pixels and removed about 254 draws, but regressed measured ABBA frame rates from roughly 17 to 15.8 fps and required about 25–32 MB of buffers. All broad prototypes are withdrawn; their patches, controls and costs remain in the packet. A broader renderer change now needs an actual GPU/driver trace and program-variant attribution. The startup, steady wide-view and physical-phone targets remain open; WebGPU has not been ported or benchmarked.

The subsequent [bounded native trace attempt](../artwork/coastal-home/reviews/steady-trace-attempt-2026-10-29/README.md) completes three native 2K control/query phases around 17 fps, then reaches its 80-second watchdog before a complete trace or program census is retained. Startup/setup consumed about 60 seconds, so the cutoff does not establish tracing overhead. Coarse global NVIDIA samples report 99–100% GPU activity; process counters also show substantial renderer/GPU-process CPU use. These observations do not identify a dominant shader or prove a dispatch-only bottleneck. Missing raw query/trace outputs and all producer limits are explicit in the packet; no product optimization follows from that incomplete diagnostic.

## December 6, 2026: script time per draw and per animal

Sirui saw the home run slowly on his RTX 3080 Ti. The scene is limited by the CPU at every station measured: script time per frame is about the same as frame time, and the quality governor was already at its 0.8 resolution floor. All numbers below come from 1600 x 900 headless Chromium (ANGLE D3D11) on this PC, with a fixed 15:40 clock, a visitor profile and auto quality. Other workers shared the CPU and GPU during every run, so single runs vary by up to 2x. Treat best-of-runs as the signal and the spread as noise.

### Where the frame goes

Draws are attributed to passes by framebuffer and viewport size.

| Station                     | Draws | Triangles | Beauty | Transmission | Sea mirror | Contact prepass | Shadow  |
| --------------------------- | ----- | --------- | ------ | ------------ | ---------- | --------------- | ------- |
| Lounge embed                | 772   | 2.25 M    | 240    | 223          | 0          | 217             | 73      |
| Full-screen orbit           | 946   | 2.40 M    | 301    | 282          | 0          | 276             | 60      |
| Clifftop entrance (walking) | 3,540 | 4.81 M    | 1,409  | 1,296        | 737        | 0               | 66 + 16 |
| Entry stairs (walking)      | 561   | 2.33 M    | 165    | 160          | 0          | 129             | 89      |

The transmission pass redraws every opaque object, because the infinity pool, the garden water, the rill, the bar bottles and the hopper glass are transmissive and in view. A CPU profile at the entrance, taken after the first change below, gives about 53 ms in three's render, 23 ms in wildlife (15 ms of it the sea lions and seals, 5 ms the raccoon), 17 ms in the sea mirror and 3.5 ms in the coastal surf, per frame. No GPU timer was taken. GPU milliseconds per pass are not measured.

### Changes

1. **Skip identical uniform-array uploads** (`assets/js/home-scene/uniform-cache.mjs`, `installUniformCache`, installed in `controller.mjs` after `renderer.info.autoReset`). Three r164 caches single uniforms but uploads arrays every time. Every mesh has its own material, so the light-installation packs and the static light field were re-sent on every draw. At the entrance, `uniform3fv` calls fell from 37,691 to 5,785 per frame, and `uniformMatrix4fv` calls from 5,497 to 2,295. The comparison is exact, so pixels cannot change. Test: `test/uniform-cache.test.mjs`.
2. **Act wildlife for a shadow only where the shadow can reach a view** (`wildlife.mjs`: `shadowReachesView`, `due`; `view-log.mjs`: `createViewLog`; wired in `environment.mjs` `createPacific`). In the room views, the beach's sea lions and seals, the raccoon and the rabbits were drawn only into the house-sized sun shadow, and so acted every frame. Now:
   - An animal drawn in any colour pass still acts every frame.
   - An animal whose shadow capsule can reach a frustum drawn in the last second acts on every third frame.
   - Other animals act on every twelfth frame, as unseen animals did before.
   - A jump of the scene clock poses every animal at once.

   Average wildlife script per frame over 3 s (three runs of each build):

   | Station | Before    | After      |
   | ------- | --------- | ---------- |
   | Embed   | 22 ms     | 7.5 ms     |
   | Stairs  | 21–27 ms  | 3.3–4.0 ms |
   | Orbit   | 21–104 ms | 7–18 ms    |

3. **One scene walk for the contact prepass's exclusions** (`realism.mjs`, `createFinish`, `contact.render`). This replaces SSAOPass's override and restore walks, which also built a Map of every object's visibility. In the page, that pair cost 0.22–0.9 ms a frame, against 0.06–0.22 ms for a plain walk.

### Before and after, per station

Before is the original build, after is the committed code. Each cell gives the best of the runs, with the number of runs in brackets. Script is the median per frame in the best run.

| Station           | Draws before / after      | Triangles before / after  | Script before / after | fps before / after  |
| ----------------- | ------------------------- | ------------------------- | --------------------- | ------------------- |
| Lounge embed      | 763–772 / 762–772         | 2.0–2.25 M / 2.2–2.3 M    | 45 / 33 ms            | 17.5 (3) / 26.3 (4) |
| Full-screen orbit | 938–946 / 938–946         | 2.15–2.4 M / 2.35–2.46 M  | 56 / 32 ms            | 19.6 (3) / 26.3 (4) |
| Clifftop entrance | 3,156–3,564 / 3,200–3,559 | 4.8 M / 4.8–4.9 M         | 122 / 107 ms          | 10.1 (3) / 8.5 (4)  |
| Entry stairs      | 561–568 / 562–564         | 2.24–2.33 M / 2.25–2.36 M | 39 / 24 ms            | 21.7 (2) / 32.3 (4) |

At the entrance, script fell but fps did not rise beyond the noise. There the animals are drawn, so change 2 does not apply, and the remaining cost is draw submission across three full-scene passes.

Low tier (`--quality=low`, 1280 x 720), one run of each build:

| Station  | Script before / after | fps before / after |
| -------- | --------------------- | ------------------ |
| Embed    | 46 / 32 ms            | 16.7 / 12.7        |
| Orbit    | 73 / 48 ms            | 6.9 / 25           |
| Entrance | 328 / 87 ms           | 5.2 / 12.5         |
| Stairs   | 81 / 15 ms            | 16.4 / 52.6        |

These are single runs under shared load. The embed fps went down while its script went down, which is within the noise.

### Visual check

Free-running stills cannot be compared, because the avatar, the fire and the cloth differ from run to run. The comparison therefore used:

- seeded `Math.random`
- a pinned arrival avatar
- fixed walk poses
- reduced motion

Each build ran twice. At the four stations and the night (21:30) full-screen orbit, the old and new builds match within 1/255 of each other, which is also how closely two runs of the old build match. The pencil and paint embeds differ only where two runs of the old build also differ (the fire, and the paint strokes, which are not seeded). Linked program counts are identical (172 in the room views, 186 after walking to the entrance, in both builds).

### What did not help

- **A faster compare loop in the uniform cache.** A microbenchmark of about 12,000 uploads per frame showed no difference, so it was withdrawn.
- **Cropping the transmission pass.** The union of the transmissive rectangles covers the whole screen at the stations.
- **Culling small objects.** Few draws are under 2 px: about 9% of the beauty draws at the entrance are under 8 px.
- Batching and shared materials had already been withdrawn on October 29 (see above).

### What remains

- **Draw submission at the entrance, revisited December 25.** [Behind the stair walls](../artwork/concepts/coastal-home/2026-12-25-gate-cost/README.md) compares the full list with two and five stone meshes as occluders. The primary opaque list now skips fully covered objects after drawing the shadows. On the RTX the saving reached 866 draws per frame on the upper flight. The two gate repeats disagreed on overall frame time. The first step and other devices still need work.
- For the results of sharing the frame's matrices and keeping a list of the cutaway parts, see [December 11](#december-11-what-the-house-repeats-each-frame).
- **The quality governor** (`quality.mjs`) now asks for three additional occluders when frame submission repeatedly occupies at least 60% of a frame longer than 40 ms. It takes eight such frames to fill the counter. Each cheaper frame moves the counter one step back, and the extra tests stay on until it empties. Tier changes still require their own GPU evidence.
- **A terrain-aware shadow bound** would let more animals drop to the twelfth-frame rate.
- **Unexplained: entrance wildlife timing.** At the entrance, the new build's wildlife update read 28–39 ms against 16 ms in one paired run, with one stall of about 1.5 s. With no animal skipped there, the code path should be identical, and the paired suite samples (27.9/26.6 against 26.3/21.7 ms) did not show the gap. This needs a quiet-machine A/B.

## December 10, 2026: the first seconds of the pages (MacBook)

That day Sirui asked for everything to "run super smoothly" for "normal common site visitors, as either using a PC or laptop", by steps of rising difficulty ([the ladder](todo.md#december-10-speed-polish-and-reach-as-a-ladder-by-difficulty)). This section holds the measuring that the ladder's first rung asked for (Y2, Y3, Y7) and the four small changes it led to. The pictures and CSV files are in [the journal entry](../artwork/concepts/looks/2026-12-10-first-seconds/README.md).

All numbers come from the MacBook (Apple M6, 12 cores, macOS 27.3) and Chrome for Testing 145 with a visitor profile. The folder was built as the deploy builds it and served locally over HTTP/2 with gzip. Each load had an empty cache, 10 Mbit/s down, 5 up, 40 ms a request and a 1440 by 1000 window, and each number is the median of three loads. "Before" is the site at `4b6a83218`. A KB is 1,024 bytes.

### What makes the first paint late

Time to the first text or picture on screen, before any change:

| Page                   | The Mac as it is | Processor slowed 6 times | Slowed 6 times, no GPU | Slowed 6 times, drawing through SwiftShader |
| ---------------------- | ---------------- | ------------------------ | ---------------------- | ------------------------------------------- |
| Home                   | 0.43 s           | 0.52 s                   | 0.50 s                 | 5.61 s                                      |
| Blog post              | 0.44 s           | 0.47 s                   | 0.50 s                 | 2.23 s                                      |
| Blog index             | 0.53 s           | 0.62 s                   | 0.63 s                 | 2.46 s                                      |
| Publications           | 0.48 s           | 0.62 s                   | 0.63 s                 | 3.47 s                                      |
| CV                     | 0.45 s           | 0.55 s                   | 0.62 s                 | 2.50 s                                      |
| Project (DesignWeaver) | 0.44 s           | 0.58 s                   | 0.58 s                 | 2.39 s                                      |

- Slowing the processor six times adds about a tenth of a second. Taking the GPU away adds nothing more. Sending the page's drawing through SwiftShader adds two to five seconds. In that last column the load event still comes at 1.2 to 2.8 s: the page is ready and waits to be drawn.
- So on this Mac the blank seconds of the audit's "busy laptop" condition (N22: processor slowed six times, GPU in software) come from SwiftShader and not from the site's scripts or styles. The column was timed without the tool's pictures, which slow that mode further (3.6 to 6.4 s with them). Claude's reading: an ordinary laptop draws pages with its GPU, so the second column is the one to work on, and the fourth matters only for the 3D home on a machine with no GPU.
- With the processor slowed six times, long tasks block 0.02 to 0.18 s of a load and the longest single task is 0.07 to 0.12 s. Script is not what a reading page waits for.
- What it waits for is files. A reading page makes 112 to 126 requests, and the two Inter files were 498 KB of what it fetched: 59% of the CV's 846 KB and 56% of a blog post's 892 KB. The home page fetched 1,596 KB, of which 773 KB were five font files (the two Inter files, Font Awesome's solid and brands files, and Academicons).
- Text first appeared in the fallback font, and Inter replaced it 0.6 to 1.2 s later, redrawing 5 to 9% of the screen.

### The four changes

1. **The dog on the blog index's button** was a 1,024 px PNG of 1,672 KB, drawn about 50 px wide. The build already made a 480 px WebP of it (40 KB), and `_pages/blog.md` now asks for that one, with the PNG as the fallback.
2. **The Publications view switcher** appeared from nothing when `paper-constellation.js` was ready. The search box beside it crossed the row (530 px at 1440 px wide) and the list moved: a jump of 0.126, nearly all of the page's 0.129. Its place is now kept while it is hidden (`_sass/_publications.scss`), and given back where no script will run.
3. **The top padding of every page** was 57 px in the stylesheet, while the bar is 60 px tall (70 px under 768 px wide, 1 px more in Graphite noir, 6 px more in Screen print). `progress-bar.js` corrected it 50 ms after the load, so every page dropped by 3 px, or by 13 px on a phone. The stylesheet now holds the bar's height (`--site-top-bar-height` in `_sass/_layout.scss`, `--site-top-bar-extra` in the two looks), and the script finds nothing to correct.
4. **Inter is cut in two** (`bin/subset_inter.py`, `_sass/_reading.scss`). A small file for each style holds Latin letters, punctuation and the arrows and signs the pages use: 438 characters, 94.0 KB upright and 101.0 KB italic. The whole files (239.5 KB and 258.4 KB) stay, and a browser fetches one only for a page that shows a character outside the small file. `bin/list_font_fetches.cjs` opened every page in Chromium: 4 of the 115 do (three design records with Greek letters and superscripts, and Light Paths, whose chart labels a curve "∝ 1/√time"), and the fonts a page fetches fell to 94.0 KB at the median. Every layout feature that acts on a kept character, both variation axes and the glyph names are kept. `bin/compare_font_drawing.cjs` draws all 428 visible characters and 72 lines of text from each file of a pair, each file alone in a fresh Chromium, at three weights, four sizes and one and two device pixels a pixel: 0 of 51 million pixels differ and no line changes width. `bin/compare_site_builds.cjs` photographed whole pages from the build before the split and the build after it (six pages, Light Paths and a graphics record, at 1440 and 390 px): 12 of 16 are identical; the home page at both widths and Publications on a phone differ no more than each differs from itself photographed twice; Light Paths differs in 3 pixels of two tick marks by 1 to 3 levels of 255 when the Mac's GPU draws it, and in none when it is drawn in software.
   - The first cut dropped the glyph names (the `post` table's format 3), and its proof drew only at two device pixels a pixel. Whole pages photographed at one showed some letters shaded differently, up to 108 levels of 255 on single pixels, though the outlines, advances and kerning of all 438 characters were the same in both files, the letters stood at the same places to a millionth of a pixel and the browser used the same font instances. Cutting the character map alone, the Mac name records, the glyph numbering, the WOFF2 transform, the GPU flag and Chromium's two font back ends changed nothing; keeping the glyph names brought every pixel back, for about 4 KB a file. Why the names matter to the browser is not known. So the proof draws at both densities now.
   - The first cut missed something, and the browser showed it. A scan of the pages' text found 3 pages needing the whole file, yet 4 of the 6 measured pages still fetched it. The cause was marks a browser draws by itself in the text font. All four pages have `<details>` summaries, and they asked for the hollow list bullet (U+25E6) and for the range that holds a summary's triangles (U+25B8, U+25BE). No page's text holds these. The six such marks are in the small file's range now, and the check asks the browser.

### Before and after

The site before (`4b6a83218`) and with the four changes, processor slowed six times as in the plots, median of three loads:

| Page                   | First paint    | Fetched in the first 8 s | Until the page stops changing | Layout shift   |
| ---------------------- | -------------- | ------------------------ | ----------------------------- | -------------- |
| Home                   | 0.52 to 0.51 s | 1,596 to 1,294 KB        | 2.0 to 1.5 s                  | 0.029 to 0.027 |
| Blog post              | 0.47 to 0.52 s | 892 to 590 KB            | 1.3 to 1.1 s                  | 0.003 to 0.001 |
| Blog index             | 0.62 to 0.56 s | 2,484 to 707 KB          | 2.5 to 1.1 s                  | 0.003 to 0.000 |
| Publications           | 0.62 to 0.60 s | 1,160 to 858 KB          | 1.6 to 1.3 s                  | 0.129 to 0.000 |
| CV                     | 0.55 to 0.61 s | 846 to 544 KB            | 1.4 to 1.0 s                  | 0.003 to 0.000 |
| Project (DesignWeaver) | 0.58 to 0.60 s | 1,050 to 749 KB          | 1.5 to 1.4 s                  | 0.003 to 0.000 |

- The first paint did not move. Loads of the same build differ by up to 0.06 s here, and the three changes without the font split read 0.53 to 0.60 s.
- As the Mac is, the first paint is 0.41 to 0.48 s after against 0.43 to 0.53 s before, and Inter replaces the stand-in font 0.38 to 0.96 s after it against 0.66 to 1.23 s (slowed six times, 0.26 to 0.81 s against 0.59 to 1.17 s).
- In WebKit (Playwright's 26.0) the six pages at 1440 and 390 px fetch the small Inter files only, keep the top bar's height as their padding from the start, overflow nowhere and log no errors.
- `main.css` (117.5 KB as sent) is now the largest file of a first visit to five of the six pages. On the blog index one picture below the first screen (153 KB) is larger.

### Tried and not kept

- **A preload of the whole upright Inter file.** Four of the six pages stopped changing 0.5 to 1.0 s sooner, and the first paint came 0.1 to 0.3 s later on all six. The emulated connection shares its bandwidth among requests and knows no priorities, so a preload competes with the stylesheet harder than it would behind a real server; even so, a later first paint is the wrong trade for a reading page.
- **A preload of the small upright file** (after the split). At 10 Mbit/s and 40 ms the first paint came 0.06 to 0.11 s later on all six pages, while four stopped changing 0.4 to 0.7 s sooner. At 50 Mbit/s and 20 ms: 0.00 to 0.06 s later, 0.1 to 0.2 s sooner. Not kept: whether a page should wait a little for its own font is a question for the design of the loading moment (Y15), not a free gain.

### The 3D home's opening

From the click on the 3D card until the scene reports itself ready: 5.70 s as the Mac is and 12.97 s with the processor slowed six times (median of three). The opening makes 255 requests for 4,612 to 4,780 KB, which alone take 3.8 to 3.9 s at 10 Mbit/s. This is where fetching before the click (Y13) would be felt most.

### What remains for the first seconds

- **Icon fonts.** The home page fetches 470.5 KB of fonts; 276 KB of it are Font Awesome's solid and brands files and Academicons, for a few dozen icons. Publications and the project page fetch the solid file too.
- **The home page's hero.** In some loads its text block moves when the world heading appears, about 0.4 s in (0.02 to 0.04 of layout shift), and the record carousel settles at about 0.9 s (0.005).
- **Lazy pictures.** Images below the first screen are mostly fetched anyway: 10 of 11 on the home page (62 KB), where 7 of them are not marked lazy, and 5 of 7 on Publications (228 KB), all marked lazy, because Chromium fetches lazy pictures within a distance of more than a screen. Y4 ended on December 11 without changing them: a preconnect to `cdn.jsdelivr.net` changed nothing measurable, a modulepreload has nothing to fetch for the first screen, and the unused Material Icons stylesheet from Google Fonts left every page ([the journal entry](../artwork/concepts/looks/2026-12-10-first-seconds/README.md)).
- **Paper badges.** The home page's selected papers load Altmetric's and Dimensions' badge scripts from three outside hosts (`d1bxh8uas1mnw7.cloudfront.net`, `badge.dimensions.ai`, `embed.altmetric.com`) 0.09 to 0.24 s into a load, for papers below the first screen. Loading them when the papers come near the screen would take three outside hosts out of the first second.
- **Splitting `main.css`** by kind of page (Y12), now that it is the largest file of most first visits.
- **Silkscreen on a phone.** Before, the page dropped 19 px after loading there (0.021); now it holds still (0.0002 in three loads). Once, in one earlier load, the home page's title was first set over more lines and wrapped again when the look's display face arrived (0.256). Three more loads did not show it; the display face's arrival belongs to the design of the loading moment (Y15).

## December 11. What the house repeats each frame

In the study, the same two pieces of JavaScript took an average of 6.00 ms per frame before the change and 1.88 ms after. This is a measurement on the Windows laptop's Intel Arc with Chromium and Direct3D 11. It does not predict a visitor's frame rate.

| Work in a study frame          |  Before |   After |
| ------------------------------ | ------: | ------: |
| Updating world matrices        | 4.44 ms | 1.84 ms |
| Opening or closing the section | 1.56 ms | 0.03 ms |

The house file has 19 roof groups and five ceiling groups. The loader already visits them to attach materials. It now keeps their references for the lift and the stacked rooms, saving a search through the whole scene on each frame. Moving plants and the lifted copies still take their pose from the originals.

Once the people and furniture have moved, the mirror, depth and colour passes can share their world matrices. The draw restores three's automatic updates even on an exception. Shader warm-up, still photography and other renders outside the frame keep their own updates.

**How I checked.** I compared the two paths against `a64198076` inside one running study, in groups of four frames, old, new, new, old. There were 64 frames of each with ten rooms loaded, at 1:20 pm on October 2 on the scene clock. The timers surround the scene's `updateMatrixWorld` calls and the section update. The former ran twice per old frame and once per new frame. Both paths had a median 733 draw calls. The median time from the start of the section update to the end of drawing was 75 and 67 ms. That larger interval includes waits on the GPU. The local record is `.jekyll-cache/visual-qa/w19-dec11/paired.json` with `paired.cjs` and `y5-paired.mjs`.

**What varied.** Four fresh browsers with `bin/measure_coastal_views.cjs` gave the following frames per second. The original study itself fell from 20.3 to 11.0. The two new study readings were lower than both originals, and the order reversed outside. On a shared laptop the total is inconclusive. Recheck the entrance and the coast on the quiet PC before changing the quality settings.

| View                 |  Old |  New | New |  Old |
| -------------------- | ---: | ---: | --: | ---: |
| Study                | 20.3 | 10.2 | 8.7 | 11.0 |
| Outside              |  4.3 |  3.1 | 3.8 |  2.9 |
| 160 m from the house |  3.5 |  3.2 | 3.6 |  2.8 |

`bin/compare_coastal_stills.cjs` found zero changed pixels in all three views in both comparisons and both repeat controls. Both tools now address the interactive canvas by class. A room transition leaves another canvas in the same container with a copy of the old picture. The first motion run stopped at that ambiguity, so I started the four runs again. See `y5-interleaved.json` and `y5-stills/parity.json` in the same folder.

## December 11. Reading with Duh and the appearance panel

I watched [the post on specialists and generalists](/blog/2026/specialists-generalists-ai-distributed-cognition/) on the Windows laptop. Chromium recalculated layout **487 times** across the four six-second samples with Duh, and zero times without him. His shadow followed his feet by changing its top position every frame. Keeping the same position in the stylesheet and translating the shadow with the foot brought the layout count to **zero in all eight repeat samples**.

The script timings tell a different story. Each pair below is the page's total script time in milliseconds per animation frame, one visit in each order. With Duh, both closed-panel readings were higher in the second set. The animation and the load on this shared laptop varied between visits. This test shows a saving in layout. It has yet to show a reduction in total script time.

| Duh | Appearance panel | Original script time | With the translated shadow | Layouts before | Layouts after |
| --- | ---------------- | -------------------- | -------------------------- | -------------- | ------------- |
| Off | Closed           | 1.00, 0.78           | 1.21, 1.57                 | 0, 0           | 0, 0          |
| On  | Closed           | 15.66, 8.51          | 34.54, 16.92               | 76, 108        | 0, 0          |
| On  | Open             | 37.05, 6.90          | 23.78, 20.83               | 102, 201       | 0, 0          |
| Off | Open             | 1.04, 2.92           | 6.98, 1.94                 | 0, 0           | 0, 0          |

### Where the page measures itself

- In `duh-page.mjs`, `frame` asks for a scan when the page or its edges change. `scan` reads text ranges, protected elements and their styles, pictures, controls, rules and the edges in `duh-edges.mjs`. Scrolling triggers an immediate scan of the text and defers the edges. Choosing or checking a seat can read the main column, lines of text, the pinned ancestors of a control and the corners of a round picture. The viewport and safe insets are read at setup and on viewport changes. The resting frame uses stored geometry. The shadow was a layout **write**.
- The open panel in `glass-ink.mjs` samples the background in a grid of three by five. It reads the sheet and any picture underneath, the stack of elements and their background colours. Opening can sample up to eight more frames as the veil lifts. A scroll or resize schedules a pass at most once every 90 ms. An open panel also checks every 1.2 seconds and when the theme changes. Closed sheets stop that timer.
- `theme.js` measures the control and the available width to place the open menu. `site-media.mjs` measures the rail or the hour marks when positioning controls. The playing volume wave writes a transform from the audio level. The separate hover effect in `glass-motion.mjs` reads the card on pointer movement and writes custom properties in its animation loop.

### Repeat the reading test

Serve a production build on the loopback address. For example, with the root preview on port 4187, run `node bin/measure_reading_frames.cjs http://127.0.0.1:4187/ .jekyll-cache/visual-qa/reading-frames.json`. Use a fresh output name each time. The probe blocks external traffic, requests the noon theme and checks the article, Duh and panel state before and after each sample. The off condition serves an empty entry module for Duh. The open condition clicks the theme button.

The busy-laptop condition uses a 1440 × 1000 viewport, Chromium's sixfold CPU slowdown and SwiftShader, 10 Mbit/s down, 5 up and 40 ms latency. There is a 4.5 second pause after page setup. The probe divides Chromium's change in `ScriptDuration` by the observed frame count. The local files are `y6-reading.json` and `y6-shadow.json` in `.jekyll-cache/visual-qa/w19-dec11/`. The second set changed only the compiled companion module. Next, profile the portrait draw during a fixed action to separate it from the time spent measuring the page.

## N22 and Y1 on December 13

### Six pages on December 9

[Desktop review, section 7](evidence/pc-review-2026-12-13/README.md) recovers measurements at `5b75519af`. Each triplet gives first paint, largest paint and total blocking time in seconds. The host was 45–100% busy. Treat the entire table as provisional and compare only within it. These are simulated conditions on the desktop. The portfolio post is the article about building a site.

| Page                 | Strong KB / requests | RTX 1440 × 1000    | CPU slowed 6×, software GPU | Phone 390 × 844, CPU slowed 4×, 1.6 Mbit/s |
| -------------------- | -------------------- | ------------------ | --------------------------- | ------------------------------------------ |
| Home                 | 1,796 / 156          | 1.05 / 1.05 / 0.20 | 1.16 / 2.15 / 5.74          | 2.50 / 2.70 / 3.25                         |
| Portfolio post       | 1,197 / 127          | 0.91 / 1.15 / 0.05 | 1.14 / 8.34 / 5.10          | 2.52 / 6.52 / 2.40                         |
| Publications         | 1,621 / 136          | 1.08 / 1.08 / 0.04 | 1.20 / 2.90 / 5.18          | 2.68 / 5.02 / 1.92                         |
| CV                   | 1,054 / 118          | 0.86 / 0.86 / 0.05 | 1.13 / 2.35 / 4.24          | 2.65 / 2.82 / 2.52                         |
| Graphics Performance | 1,574 / 118          | 0.68 / 0.68 / 0.04 | 1.36 / 2.24 / 2.65          | 2.49 / 2.76 / 0.96                         |
| Blog index           | 2,785 / 124          | 0.76 / 0.76 / 0.04 | 1.16 / 1.79 / 2.96          | 2.77 / 2.90 / 0.67                         |

The December 9 medians from clicking 3D to ready were 24.1 s on the strong machine, 45.5 s with the slower CPU and software GPU, 48.5 s with the slower CPU and real GPU, and 58.7 s on the phone profile. Check whether the 60 s endpoint was a timeout before using the phone median. About 6.3–6.5 MB arrived in 254 requests through ready. The separate 437 KB figure covers downloads before the first frame. The earlier 357 KB estimate covers files outside a size budget. Reconcile by URL and timing before subtracting either number.

**Original order of investigation.** The desktop ranked badge scripts (157–167 KB), immediate search downloads (37 requests), the blog image (1,672 KB), the 3D quality governor and fonts (745 KB at home). The [December 10 measurements](#december-10-2026-the-first-seconds-of-the-pages-macbook) and the current site supersede parts of this ranking. The blog image has changed. Verify the request initiator and what actually arrives before the first interaction before repeating earlier optimizations.

### December 13 control

At `aab95f6bc` the [RTX run](evidence/pc-review-2026-12-13/README.md) found 9.8 fps at the entrance, 102 / 121 ms median / p95 frame time and 3,598 draws. The entry stair reached 33.3 fps. The older upper-floor camera remains unidentified. Whole home paused for 9.5, 10.2 and 10.0 s on first use. The separate open-to-ready median of 22.3 s is provisional under high CPU load. Reusing one profile changed both network and program caches. None of these results establishes a speedup over the unrecorded earlier walks.

At 2560 × 1440 the three exterior views ran at 8.8–9.6 fps. Disabling sea reflections saved about 26 ms in the paired outside sample. This measures removal of the effect. Only a matched test with the reflection visible can establish a usable saving.

### December 27. Which details can a visitor see?

[Ten comparisons against the house at `1e45416c6`](../artwork/concepts/coastal-home/2026-12-27-sightlines/README.md) put the first three tests in order. Keep the hands on the keyboard without collapsing the wrists. Keep the place and movement clear across a dive. Then check what the camera shows at the top of the stair. The first two use the existing animation tracks and the existing status line.

The next graphics comparison should start at the desk, at the breakfast counter and at the gate in that order. Check the hand and the object it touches at 390 px before adding detail. Measure changes to the shirt and lamp against the same moving figure. At the gate retain the lines of the handrail and the cliff edge while testing distant detail. Use the [native comparison procedure](coastal-comparison.md). Discard a cheaper frame that loses the path or the action. The visual ranking concerns the 3D visit. The earlier six-page measurements and their limits still stand.

### Quality floor for the next comparisons

This is a working standard derived from the site brief. The PC’s original wording stays on that machine.

- On the six routes keep text readable during loading, keyboard and touch navigation available, focus visible and figures legible at phone width. Check the real largest paint element, input stalls and layout movement on each route.
- Keep the opened stair, planted feet, readable rooms, moving water, glass, lamp glow and shadows. Preserve Pause, reduced motion, the 2D fallback and the ability to leave while 3D loads. A blank or unresponsive frame counts against the result even if the final still matches.
- Fix the camera, time, seed, pose and actual buffer. Use repeated unchanged frames to set the variation expected in a still. Judge a changed image separately. Exercise a short moving path with motion enabled. Keep first frame, ready, first press, return visit and warm frame times separate.

**Three independent checks.** The laptop can trace the largest paint element on the post and publications in the page harness. The desktop can isolate Whole home program keys with its saved probe. A later exterior run can attribute sea and transmission draws in `bin/measure_coastal_views.cjs`, after checking the shadow control. Keep the measurements separate. The [review reply](evidence/pc-review-2026-12-13/reply-codex.md) gives the first assignment and the decisions on all six proposals.
