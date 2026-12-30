# Replaying the sun’s shadow from source geometry

Each 2,048² and 4,096² map in the corrected scene matched WebGL byte for byte on the test machine. Both sizes include three distinct poses and one repeated pose. The [measurements](replay-results.json) include hashes and earlier failures.

## Scope

The test replays 1,304 shadow draws with 1,644,688 triangles per map. It uses the existing draw list, scene transforms, source mesh attributes, skinning data and wind uniforms. The shader receives neither precomputed clip positions nor WebGL depth or color. A blank Playwright Chromium page runs the hardware WebGPU pass. The Node process reads the native image after the page closes. This isolates the shadow stage and does not measure frame rate or validate different adapters.

One gym marking uses an alpha test. We bound its contribution by drawing it fully opaque and omitting it, then requiring exactly equal colors and winning draw IDs. That marking contributes nothing in these views. A scene where the marking casts a visible shadow would require an actual texture sample.

## Reproduce

From the repository root, set $code to this directory and $raw to a source-capture directory containing the frame manifests, original geometry and WebGL reference. Use a fresh $out for each run.

    node $code/replay.cjs $raw $out --check
    node $code/replay.cjs $raw $out
    node $code/comparison.cjs $raw $out 0

The first command checks staging on CPU. The second requires hardware WebGPU and checks every pixel. It requires two identical passes including winning caster IDs, the gym marking test, a nonempty native map, and a change when the largest visible caster is removed. The last command draws the diagnostic image.

For the isolated wind test, $captures contains the aligned and large subdirectories. This optional check draws all 32 foliage casters on their own with the recorded GL shaders and independent WGSL.

    node $code/foliage.cjs $captures $out/foliage.json

## What changed the answer

- **Curtains.** In the first 2,048² pilot, 75 packed texels differed. The original depth shader received a false orthographic flag despite a parallel projection. Following the actual flag removed 41 differences. The corrected scene derives the direction from its projection. The replay accepts both captures.
- **Depth ties.** The original GL targets report 24 depth bits. WebGPU depth24plus, depth24plus-stencil8 and depth32float gave the same hash on this adapter. Explicitly rounding the fragment depth to a 24-bit grid before the less-equal test fixed ten differences on static triangles. The packed RGBA value is calculated separately from interpolated GL clip z/w, as in Three r164.
- **Skinning.** In three draws totaling 9,710 vertices, GL transform feedback and WebGPU float point outputs agreed at every sampled joint sum, local position and clip component after changing the arithmetic order. Bone textures combine the x term with a pre-rounded y term by fused multiply-add. The inverse bind and camera use their usual column order.
- **Wind.** The first version that passed the full 2,048² comparison still failed at four texels at 4,096². All four fell on Torrey pine triangle 1,169. The projected y coordinate of vertex 3,508 differed by 0.0000000298. A fused affine step inside the flutter smoothstep cleared those four differences. Combining the rock amplitude with its offset in a single rounding also fixed a 2,048² leaf texel hidden behind another caster. The isolated checks cover 68,025 and 273,271 occupied foliage texels.

## Reading the outputs

The GPU shadow files use RGBA8 with the bottom row first, matching GL readPixels. Owner files store little-endian 32-bit draw IDs with zero for clear. The D24 diagnostic rounds the decoded colors onto a 24-bit grid. It does not read the internal GL depth attachment.

The [pilot](pilot.png) and [corrected comparison](aligned.png) show native depth on the left and WGSL depth in the center. On the right, each colored mark means at least one packed texel changed in that four-by-four block. Coral marks a curtain, mint marks vegetation, gold marks a skinned caster and lavender marks another draw. The numerical test scores every original pixel at full resolution.
