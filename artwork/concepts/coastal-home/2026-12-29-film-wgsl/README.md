# Moving light in the tide pool

The [earlier close-up](../2026-12-29-glass-wgsl/README.md) tested opaque glass. This replay uses the transparent, animated film in `8b08a3891e`, including the measured depth map, eight screen-filtered waves, glint and reflected sky. Its split between shallow sand and dark water is present in both renderers.

![WebGL and WebGPU above, measured changes in pool colour and reflected light below](film.png)

The camera, lights and underlying scene stay fixed at 4:15 pm Pacific on December 25. Only the film clock advances from 5 seconds by 175, 350 and 700 ms. The upright 48° inspection camera uses the larger basin and the existing 384 × 384 offscreen target on an RTX 3080 Ti. The [capturer](capture.cjs) records live WebGL uniforms, geometry, lighting maps and a scene colour and depth pair rendered with the film omitted. It stores the reference images separately. The [WebGPU replay](prepare.cjs) shades the same 124 triangles with [WGSL](film.wgsl), tests against that depth and uses hardware source-over blending on that colour. No frame containing the water is given to the replay.

## Results

Every phase matched both masks exactly. Of 22,064 film pixels, 11,451 changed the colour of the scene. Across all four phases, 23 of 45,804 exposed samples differed after blending. The first composite matched exactly. Maximum absolute channel errors in [all measurements](samples.csv) stayed under 1/1024.

| Linear quantity                     | Peak error |
| ----------------------------------- | ---------: |
| Film RGBA and normal with roughness |     1/2048 |
| Reflected environment radiance      |    1/16384 |
| Blended scene RGBA                  |     1/8192 |

After 700 ms, 10,683 exposed pixels changed colour by more than 1/1024 and 10,858 changed reflected radiance by that much. Switching off the environment changed every isolated native film sample by more than 1/1024 and at least 9,846 visible blended WebGPU pixels per phase. The film with reflections off also matched across renderers. Restoring the clock reproduced the first WebGL capture byte for byte. Each repeated WebGPU phase also matched exactly.

The native environment gain read back as 1.0 in both face passes. Three.js takes the scene intensity for a standard material using the scene environment, overriding the 0.95 set on the pool material. The replay uses the measured value.

This is a moving normal field reflecting a fixed, prefiltered environment. The ocean’s planar house mirror, displaced waves, moving camera, final display pipeline and frame cost remain untested here. The existing capture harness omits the ocean in this pass. This comparison covers a single device, light and basin.

## Reproduce

`python verify.py` checks archived gates. A fresh run needs the site served at `http://127.0.0.1:8080`, the matching checkout, Playwright Chromium, Node, NumPy and Matplotlib. From the site root, use a fresh external folder. The script reuses the [beach harness](../2026-12-29-beach-wgsl/prepare.cjs), which derives its shader and camera code from the adjacent mainland, foundation and reflected studies. No old raw captures are needed.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-film-wgsl).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("pool-"+[guid]::NewGuid()))).FullName
$env:OUT="$env:WORK/raw-approach"
node "$env:STUDY/capture.cjs"
node "$env:WORK/still.cjs"
node "$env:STUDY/prepare.cjs"
node "$env:WORK/run-film.cjs" gpu
python "$env:STUDY/measure.py" gpu --plot
python "$env:STUDY/verify.py" "$env:WORK/gpu/samples.csv"
```
