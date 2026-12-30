# Sandstone in two lights

The [foundation experiment](../2026-12-29-foundation-wgsl/README.md) now extends to the carved mainland and the ceiling above the cave. Eight draws replay 207,766 triangles per camera using the same WebGPU shader, with an extra light-well term where the source material uses one. **Matched inputs pass. Substituting a capture from a different page load still fails.** Keep this experiment outside the live renderer.

![Crossing 16 shows the original, WebGPU and unweathered cut in the winter afternoon and near solar noon in April](sandstone.png)

The comparison shows the lower 218 rows of the mirror before wave distortion. The control leaves the foundation alone and removes weathering from the albedo of the four added draws. Look at the lighter bands near the opening in the center. Bump, lighting and fog are unchanged.

## Measurements

The same five cameras ran on Chromium with an NVIDIA Ampere adapter at 16:15 Pacific on December 25, 2026 and 12:53 Pacific on April 2, 2026. The April sun reaches the pool through the shaft, and the captured sun patch becomes active. The December state has aperture light only.

| Draw family               | Triangles per view | Covered samples over ten views | Any RGB change | Peak linear channel difference |
| ------------------------- | -----------------: | -----------------------------: | -------------: | -----------------------------: |
| Four foundation draws     |            109,795 |                        385,506 |            113 |                     0.00024414 |
| Two carved mainland draws |             96,397 |                        196,340 |             53 |                     0.00024414 |
| Two ceiling draws         |              1,574 |                         15,770 |              5 |                     0.00012207 |

All ten coverage maps and all winning group labels match. Each run reads the actual positions, vertex colors, normals, matrices, active lighting constants, packed sun shadow texture, three light-field arrays and prefiltered environment. The recorder checks that each linked material shares those textures. Only inputs go to WebGPU. The WebGL diagnostic labels travel in the separate albedo buffer's alpha channel. The replay assigns its own labels from mesh names.

The original material's two ellipse integrals in `assets/js/home-scene/light-well.mjs` are implemented in [well.wgsl](well.wgsl). Turning off only that term changed 139 mainland pixels in December and 197 in April, with a peak linear difference of 0.004395 in April. No ceiling or foundation pixels changed in that control. These views only exercise a small part of the well. The ceiling's vertex alpha has no effect on RGB in this opaque pass.

## Three ways to compare moving water

Each row uses the same 17,124,134 covered samples across two light states, five cameras and four wave offsets. Differences are measured on the 8-bit water output. Counts across these trials must stay separate.

| Input comparison                                       | Any RGB change | Above two codes | Largest change |
| ------------------------------------------------------ | -------------: | --------------: | -------------: |
| Both saved results injected into the same full scene   |             68 |               0 |              1 |
| Original scene, replacing only color and depth matches |             69 |               0 |              1 |
| Fresh scene compared with the saved WebGPU result      |        547,121 |         147,336 |             35 |
| Fresh scene compared with the saved WebGL result       |        547,082 |         147,336 |             35 |

**Paired replay** runs both saved materials through the same mirror draw order, depth tests and transparent layers. The full mirror differs at 132 texels by at most 1/4096 linear. The four-draw unweathered control moves 9,152 water samples above two codes.

**Frozen replay** holds the original mirror and depth fixed. An additional replay exports fragment depth as a 32-bit float and checks that RGB and group labels remain identical to the first WebGPU replay. A replacement is eligible only if the original mirror exactly matches the isolated WebGL RGBA and the replay depth agrees with the full scene within a single 24-bit depth step. This identifies 494,337 samples. Other pixels, including blended surfaces, retain original values. Unweathering only the added draws changes 8,951 water samples by more than two codes. The all-sandstone control changes 4,645,911.

**Live comparison** exposes a failure on a second load. Even the saved WebGL result differs from newly drawn WebGL above the same threshold. December has 98,785 differences above two codes and April has 48,551 for each API. These matching counts do not establish that all locations are identical. Changes in scene state between loads need further diagnosis. Preserve the exact failure and compare the loaded geometry, sun shadow atlas and light-field snapshots on the same frame before considering a runtime handoff.

This is an offline replay. Other surfaces, the three small physical stone variants, light texture generation, speed and other GPUs remain open.

## Verification

Run `python verify.py --paired-only` in this directory for the matched-input checks. Running `python verify.py` also requires the live page-load comparison to pass. That command exits with status 1 for the recorded data. The previous foundation archive and its checks are unchanged.

To reproduce from the site root, serve the local site at 127.0.0.1 on port 8080. Set STUDY to this archive directory and LAB to a fresh external path. Chromium, Playwright, NumPy and Pillow are used. The optional contact sheet uses Segoe UI.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:RUN="f2"
$env:SWAP="1"
foreach ($light in "afternoon","noon") {
  $env:WORK=if ($light -eq "noon") {"$env:LAB/solar"} else {$env:LAB}
  New-Item -ItemType Directory -Path $env:WORK
  if ($light -eq "noon") { node "$env:STUDY/prepare.cjs" --noon }
  else { node "$env:STUDY/prepare.cjs" }
  $env:OUT="$env:WORK/raw-approach"
  node "$env:WORK/frames.cjs"
  $env:OUT="$env:WORK/raw-crossing"
  node "$env:WORK/frames.cjs" --check
  node "$env:WORK/full.cjs" $env:RUN
  python "$env:STUDY/groups.py"
  node "$env:WORK/inject.cjs"
  $env:OUT="$env:WORK/swap-approach"
  node "$env:WORK/swap.cjs"
  $env:OUT="$env:WORK/swap-crossing"
  node "$env:WORK/swap.cjs" --check
  python "$env:WORK/compare.py"
  node "$env:WORK/water.cjs"
  node "$env:WORK/water.cjs" --paired
  node "$env:STUDY/depth.cjs"
  python "$env:STUDY/frozen.py"
  $env:WORK="$env:WORK/frozen"
  node "$env:LAB/water.cjs"
}
$env:WORK=$env:LAB
python "$env:STUDY/verify.py" --collect --paired-only
New-Item -ItemType Directory -Path "$env:WORK/archive"
python "$env:STUDY/proof.py"
```

`prepare.cjs` generates private runners from the verified foundation study using guarded source replacements. The table exporter labels the frozen four-draw negative control `carved_control`. The older water harness calls that texture slot `reference`. Keep raw buffers and generated files in the external lab.

## Where the page loads disagree

[Ten depth comparisons](locate.csv) locate 6,635 mirror texels where the two WebGL runs differ by more than 1/1024 on a linear channel. At every one of them the two depths match within a single 24-bit depth step. The winning sandstone surface is also at that depth. Of these texels 4,931 belong to the foundation, 1,562 to the carved mainland and 142 to the ceiling. The camera matrices agree within 1.8 × 10⁻¹⁴. This points to a change in shading between visits.

The earlier winter run used identical probe textures. Some prefiltered environment and shadow textures changed. The later substitution did not save a second set of those textures, so neither change can be named as the cause. Capture both on the same draw on each visit before testing a fix.

For [the diagnostic](locate.py) set `WORK` to the mainland lab folder with the two light states and `PRIOR` to the earlier foundation lab folder. It reads the raw buffers kept outside the repository.
