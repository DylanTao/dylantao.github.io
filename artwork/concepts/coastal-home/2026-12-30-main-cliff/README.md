# Eight pixels on the cliff

The [moving camera](../2026-12-30-surf-post/README.md) looks toward the house from the Pacific. In the middle pose, eight pixels of the cliff looked different in WebGPU. Both programs drew the same triangle at the same depth. They disagreed about which way to lay the texture across the stone.

![The unlit cliff and its surface normals. Enlargements show the two groups of four pixels where the texture changed direction.](diagonal.webp)

## A diagonal face

On triangle 15,607 of the second mainland bluff draw, every vertex has exactly the same value of x minus z. In exact arithmetic the face normal has equal absolute x and z components. The [sandstone shader](../../../../assets/js/home-scene/realism.mjs) compares those two magnitudes to decide whether to place weathering on the xy or zy plane.

[The first WebGPU run](original.json) used the built-in cross product. It chose xy on two groups of four pixels. Forcing zy matched the reference in both groups, but missed 27,480 normals across the frame. The [calculation from the measured derivatives](tie.json) shows why. For the two screen derivatives a and b, each component of the cross product subtracts one product from another. Which one gets rounded first matters here.

```wgsl
let a = dpdx(p);
let b = dpdy(p);
var flatNormal = normalize(fma(a.yzx, b.zxy, -(a.zxy * b.yzx)));
```

With two separately rounded products the difference between the absolute normal components is zero. Keeping the second product fused makes the difference negative. Keeping the first fused gives +0.0000000596, one float32 step at this magnitude, and chooses zy in both groups. Only this last expression matched the material throughout the frame on the tested adapter. This is a device observation. The experiment does not establish how every GPU compiles a cross product.

## What passed

[The comparison](main-cliff.cjs) uses eight sandstone draws, 207,766 triangles in all. WebGL records the unlit material outputs, the draw ID and depth in separate passes. A fresh WebGPU page gets object-space positions, normals, vertex colors, indices, matrices and material constants. It receives no reference images or preprojected vertices. The runner extends [the earlier shader](../2026-12-29-foundation-wgsl/material.wgsl) to include the same intertidal ledges, shell growth and dressed stone as the site.

At [1280 × 720](720.json) all three full viewports pass. Sandstone covers 735,316, 736,322 and 737,289 pixels. Every draw ID and depth agrees exactly, including the repeated third pose. Peak errors are 0.00001187 for base color, 0.00003553 for normals and 0.00000060 for roughness. The material limit stays at 1/1024 and the depth limit at 0.00001. Omitting the weathering misses 732,272 pixels in the first pose.

At [1920 × 1080](1080.json) the same test passed all three poses and the repeat. Sandstone covers 1,654,478, 1,656,725 and 1,658,931 pixels. Peak normal error reached 0.00008575. Depth and ownership were exact again. Removing weathering missed 1,649,417 pixels in the first pose.

These are single-sample offscreen targets on one RTX 3080 Ti. Each pose includes the sandstone geometry in isolation. Two chalk limestone draws, a cut-stone draw and all other scene geometry are outside this test. Full visibility, lighting, water, reflections and the cost of a complete frame remain open.

## Reproduce

Use the repository root with the preview on port 8080. Set CODE to this folder and ROOT to an existing external directory for new captures. Each output folder must be new. The first run deliberately exits 1 after recording its original failure.

```powershell
$env:CLIFF_VARIANT = "original"
node "$CODE/main-cliff.cjs" "$ROOT/run1"
Remove-Item Env:CLIFF_VARIANT
node "$CODE/main-cliff.cjs" "$ROOT/run1" --variants > "$ROOT/variants.log"
node "$CODE/main-cliff.cjs" "$ROOT/run2"
$env:CLIFF_WIDTH = "1920"
node "$CODE/main-cliff.cjs" "$ROOT/run3"
Remove-Item Env:CLIFF_WIDTH
node "$CODE/main-cliff.cjs" "$ROOT/run3" --check
node "$CODE/main-cliff.cjs" "$ROOT/run2" --check
python -B "$CODE/tie.py" "$ROOT/run1" "$ROOT/run2" "$ROOT/variants.log" --check
python -B "$CODE/sheet.py" "$ROOT/run1" "$ROOT/run2" "$ROOT/diagonal.webp"
```

The last four commands are offline checks and plotting from saved data. They use Node, NumPy and Pillow. The [diagnostic](tie.py) checks the face intersection and float32 operations. In the two recorded native middle poses, base color, depth, draw IDs and both enlarged patches match exactly. The near-zero x component of the native normal changes by at most 2.78e−17 elsewhere between loads. The per-run repeat check requires identical recorded bytes.
