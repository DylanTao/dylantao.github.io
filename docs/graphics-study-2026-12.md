# What survives a smaller representation?

Graphics Lab research notes · December 24, 2026 · selected work through December 2026

Look at the hole under the reading lamp and the seven tips of the maple leaf. One is easy to miss when comparing entire images. The other is easy to round away by compressing a curve. These are the two features I would check before spending a visitor's time on a new renderer.

**First result.** Sixteen-bit positions are worth another experiment on the lamp. The leaf already has an economical description. Keep the live meshes, lighting controls and WebGL2 path. The [reproduction notebook](../artwork/concepts/coastal-home/2026-12-24-lantern-precision/README.md) includes code, camera angles, error thresholds and measurements for both experiments.

![The same opening rendered with float, 8-bit and 16-bit positions](../artwork/concepts/coastal-home/2026-12-24-lantern-precision/rim.webp)

The 8-bit version dents the top of the small ring. At 16 bits the three coordinates take 49,620 bytes including their bounds, against 99,192 for Float32. This saves 49,572 bytes across 8,266 centres. Colour, scale, opacity, orientation, the decoder and any GPU allocations lie outside that comparison. A small position stream can still belong to an expensive object.

![Maple silhouettes overlaid on the source outline at five Fourier orders](../artwork/concepts/coastal-home/2026-12-24-lantern-precision/leaf.svg)

A four-harmonic curve costs 72 bytes and loses the deep cuts. Eight harmonics already cost more than the 112 bytes of planar vertices. At 32 harmonics the lowest overlap at the largest test size is 98.3%, for 520 bytes. The house generates these vertices procedurally. The byte counts compare descriptions of one shape, before sharing it among instances.

## Which layer is worth changing?

Three.js manages a scene. WebGL2 and WebGPU submit work to a browser GPU. C++ and Rust can produce offline assets or compile to WebAssembly. Each choice answers a different question.

1. **Keep Three.js r164 and WebGL2 as the control.** The site uses custom materials, shadows, transparent objects, a separate warm-up queue, multiple looks and a working fallback. [Removing redundant shader preparation](../artwork/concepts/coastal-home/2026-12-24-room-views/README.md) changes an existing cost. It leaves the shading language alone.
2. **Use WebGPU for a bounded comparison.** The [Three.js migration notes](https://threejs.org/manual/pages/webgpurenderer) explain the WebGL2 fallback and the need to port custom shader materials and `onBeforeCompile` hooks to TSL and node materials. A source search finds those shader APIs across dozens of scene files. Start with a standalone sort and draw of the lantern and its overlapping orb. Include adapter acquisition, buffer uploads, sorting, drawing and device loss. Keep the decoder readback from this study outside the frame loop.
3. **Try a native language only where a CPU trace justifies it.** A worker could decode a full asset or build a spatial index once, transferring contiguous buffers. Compare JS against one compiled kernel including module bytes, instantiation, copying, cancellation and p95 main-thread stalls. [Rust wgpu](https://wgpu.rs/) can share graphics code between native and browser targets. [Emscripten's OpenGL support](https://emscripten.org/docs/porting/multimedia_and_graphics/OpenGL-support.html) maps a supported subset onto WebGL, with extra emulation for other calls. Its [optimization guide](https://emscripten.org/docs/optimizing/Optimizing-WebGL.html) makes the case for fewer calls and state changes. Porting a per-object JS loop across the Wasm boundary preserves that overhead. Desktop OpenGL is useful for an offline reference.

## Experiments in order

The two reconstructions above, the [roof timings](../artwork/concepts/coastal-home/2026-12-24-room-views/README.md) and the [Graphite roll](../artwork/concepts/looks/2026-12-24-graphite-roll/README.md) have measurements. The papers below suggest the next comparisons. I have yet to test the site with readers or on a physical phone for this study.

### 1. Compare a complete splat object with the real lamp

**December 24 result.** Keep the mesh. [The complete light and orbit comparison](../artwork/concepts/coastal-home/2026-12-24-lantern-roundtrip/README.md) includes both the shade and the orb. The encoded pair took 75,200 bytes in SPZ and the matching geometry took 12,772 bytes compressed. The two splat formats had the same decoded buffer size and sorting cost. The mesh kept a wider opening and responded to the switch. All three met the display limit in the measured orbit. A phone and a cold network remain separate questions.

Start with the [existing teaching fixture](../artwork/concepts/coastal-home/2026-12-14-splats/README.md). Export the lantern and orb both separately and together. Round-trip one pinned [SPZ](https://github.com/nianticlabs/spz) encoder. Reuse the same viewer for both decoded outputs. Check the bottom opening, the cord against the sky and the orb behind the paper as the camera crosses the shade. Then include the geometry control with the same parts and a side light. Check whether the page below still receives the right light.

- [Optimized Minimal 3D Gaussian Splatting, NeurIPS 2025](https://proceedings.neurips.cc/paper_files/paper/2025/hash/c6048c68a5e34a2bb34f9ad27e0f338b-Abstract-Conference.html) combines a smaller primitive set with sub-vector quantization. The [authors' examples](https://maincold2.github.io/omg/) suggest separating removal of points from changing their precision. Test them independently and together.
- [CodecSplat, NeurIPS 2026 presentation](https://neurips.cc/media/neurips-2026/Slides/151528.pdf) compresses intermediate features in a feed-forward reconstruction model. Revisit when a trained model and a measured decoding budget exist. The authored lantern has no latent feature stream.
- [WebSplatter, ACM Multimedia 2026](https://websplatter.github.io/) compares WebGPU sorting and opacity-aware rasterization across eleven devices. Its treatment of translucent overlap makes the paired fixture a useful stress test. [Gaussian Point Splatting, SIGGRAPH 2026](https://momentsingraphics.de/Siggraph2026.html) trades sorting for stochastic sampling and atomic operations. Evaluate temporal noise on the thin cord before pursuing a browser implementation.

### 2. Separate a silhouette from movement

[Fourier Splatting, ECCV 2026](https://mbjurca.github.io/fourier-splatting-page/) uses Fourier descriptors for boundaries of planar primitives. The leaf test borrows just that question. The independent variable is the number of harmonics. Each fit uses equal arc-length samples. A learned choice of surfaces and a trained radiance field remain untested. Revisit with a more complex boundary if its description dominates cost.

[FAST-GS](https://arxiv.org/abs/2608.01958) uses frequency information for motion over time. For a periodic breeze, hold out an entire cycle and compare a small sinusoidal basis to the existing plant motion. Then introduce a single gust and measure peak error and the loop seam. Keep the existing ocean spectrum separate. An FFT of water displacement answers a third question.

### 3. Give a moving surface a consistent hand

[Controllable Neural Style Transfer for Dynamic Meshes, SIGGRAPH 2024](https://studios.disneyresearch.com/2024/07/28/controllable-neural-style-transfer-for-dynamic-meshes/) provides a reference for controlling the direction and scale of geometric stylization. [Image-Guided Geometric Stylization of 3D Meshes, CVPR 2026](https://openaccess.thecvf.com/content/CVPR2026/papers/Choi_Image-Guided_Geometric_Stylization_of_3D_Meshes_CVPR_2026_paper.pdf) raises the further question of whether a shape change would help the style read.

Use an original drawing of a fold. On one sheer curtain compare the existing material with persistent marks in panel coordinates. Then try an offline, art-directed geometry pass with approved weights and references if available. Freeze the simulation and move the camera, then hold the camera and play 120 frames of wind. Compare reprojected mark drift, light transmission, contact with the rail and time per frame at the same exposure. Judge the return to the first frame. Avoid a screen filter that slides across the material.

### 4. Check what a character touches and where the light stays

- [ReCHOIR, SIGGRAPH Asia 2026](https://cherry-leki.github.io/projects/ReCHOIR/) treats character and object motion together. Check the distance between fingers and mug handle during pickup, sip and set-down across rigs. Measure slip, penetration and missed contact separately. Correct one phase before retargeting the whole clip.
- [MotionBricks, SIGGRAPH 2026](https://nvlabs.github.io/motionbricks/) motivates reusable interactions. Start with approaching a chair from three headings. [MaskAdapt, CVPR 2026](https://openaccess.thecvf.com/content/CVPR2026/papers/Park_MaskAdapt_Learning_Flexible_Motion_Adaptation_via_Mask-Invariant_Prior_for_Physics-Based_CVPR_2026_paper.pdf) suggests protecting occupied joints. Try a procedural glance while both feet and the mug hand keep their targets. Record cue delay and foot drift.
- [Designing Animatable Stylized Characters with Multi-Layer 3D Gaussians, SIGGRAPH Asia 2026](https://studios.disneyresearch.com/2026/11/16/designing-animatable-stylized-characters-with-multi-layer-3d-gaussians/) separates aspects of appearance on a deforming character. I tried a simpler separation in the existing Canvas drawing. In 48 poses each for pencil and chalk, the bright side stayed upper left while Duh's eyes turned around. Next check the eyes, contour and shadow during a landing at actual size.
- [Environment-aware Motion Matching](https://joseluisponton.com/motionmatching-docs/advanced/environment_features/) scores motions against nearby geometry. Test two or three existing trips against cached line and button bounds. Count frames of overlap, covered area and route selection time. A clean destination alone cannot establish a clear path.

### 5. Ask whether someone can explain a connection

[CiteSee, CHI 2023](https://arxiv.org/abs/2302.07302) explores how reading context helps people interpret citations. Here a smaller intervention can supply context using only the published papers. Open the map from its project link, choose a pair, then reach the papers. Compare with the list for two tasks. Can a reader find a known paper? Can they distinguish a direct extension from a shared question? Record the answer, route and need to backtrack in a voluntary session. No personal reading history is needed.

## What would change the decision?

Freeze the build, camera, time, actor, pixel ratio and shadow settings. Alternate control and candidate order. Log cold transfer and decoder sizes, first usable image, median and p95 frame intervals over the same pan, peak memory when observable and the number of missed frames. Separate CPU submission from GPU time and report absent measurements as unknown. Compare laptop, desktop and a physical phone. Check reduced motion, no GPU and a lost context. Skip expensive work while hidden.

Keep the initial download flat. A visual improvement must survive unseen angles, motion, depth, relighting and the slower device. A faster implementation must preserve the view. Check redistribution rights for every dependency, trained weight and asset separately. These experiments use existing site geometry and original code. No paper implementation or learned weights ship with the home.
