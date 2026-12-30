# Which reflected materials reach the water?

The carved mainland, cave ceiling and continuous cliff take priority. On the first approach they change 46,573 of 147,456 mirror texels when their color writes are withheld, fewer than the dome's 87,113. The order reverses on the moving water. Across five cameras and four wave phases each, the rock group changes 7,955,235 of 8,562,067 covered pixel samples by more than two 8-bit codes in at least one RGB channel (92.91%). Withholding the dome changes 1,387,509 (16.21%). Filtering blends neighboring texels, so these counts overlap. Per-frame mean absolute RGB changes average 23.34 codes for rock and 1.86 for the dome.

The capture uses the same mirror as the [earlier water study](../2026-12-29-reflected/README.md). Chromium on NVIDIA Ampere renders the actual WebGL scene at each camera. During each omission only the specified group's color writes are disabled. This preserves geometry and depth writes, and the script checks the draw and triangle totals. The repeated unmodified 384×384 RGBA16F images match byte for byte. Each omission can reveal earlier layers or the cleared buffer. This measures sensitivity to omission. It cannot recover isolated material radiance or predict the error of a replacement shader.

The existing WebGPU wave pass replays each capture at 1280×720 and offsets of 0, 1, 2 and 3 frames at 30 Hz with identical depth across variants. All 20 controls match exactly. Each consecutive wave frame changes at least 240,145 jointly covered pixels above the same threshold. The camera and reflected scene stay fixed within each four-frame sequence. This tests moving wave sampling and leaves live WebGPU reflection generation, transparent composition and speed open.

## What the shaders require

`inputs.json` records linked attributes and uniforms from WebGL's active program queries. Rows are camera, family, local program index, layout index and object paths. Layout entries are WebGL type enum and active size. Program indices apply only within their capture. The six rock layouts take position, normal and vertex color, 92 to 102 uniform entries and six samplers. Preserve the shadow map, environment map, contact texture and all three light-field textures when porting. The dome in these captures uses five samplers including the far canopy. Active inputs describe the linked programs, independent of which branches were executed. Runtime values and texture contents still need a faithful transfer.

The previously flagged [edge texels](../2026-12-29-mirror-on-water/EDGES.md) respond differently. On approach 0, (115, 85) goes to zero only when omitting the residual group. On crossing 0, (307, 168) does so only for the dome. Coordinates start at the lower left. Keep both as tests across the material boundary.

## Reproduction

From the site root with localhost 8080 serving the current build, set a fresh external directory as WORK. The instrumented browser alone receives the modified scripts. Run the following using the archive folder as STUDY.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
New-Item -ItemType Directory -Path $env:WORK
node "$env:STUDY/prepare.cjs"
$env:OUT="$env:WORK/approach"
node "$env:WORK/frames.cjs"
$env:OUT="$env:WORK/crossing"
node "$env:WORK/frames.cjs" --check
node "$env:WORK/water.cjs"
python "$env:STUDY/measure.py"
```

`mirror.csv` uses absolute floating-point differences on the linear HDR color channels. `waves.csv` uses absolute 8-bit channel differences over water. Both report any changed RGB pixel, peak channel change and mean absolute channel difference. The water report also counts changes above two codes. Omitted families follow the first matching rule in `inspect.js`. Flora is present at three cameras. Keep raw captures and full shader sources outside the checkout.

## Split the rock group

Repeat in a separate fresh WORK directory with `--split` on the prepare command. The second run uses six object groups matched to six linked programs. Each camera has its own control. Streaming geometry changed the total triangle counts between runs on the crossing, so compare omissions within each run. Recorded outputs are under `split/`.

The four draws in `basea` alone change 6,638,926 of the 8,562,067 samples above two codes, with a mean per-channel difference of 16.72. This continuous cliff foundation is the best first target for real material translation. Start with layout 0 of `split/inputs.json`. The main carved sandstone (`carvea`) changes 1,711,605 samples, the cave ceiling 363,728. The three small variants together have zero samples above two codes in these views. Keep their geometry and depth until other views are tested.
