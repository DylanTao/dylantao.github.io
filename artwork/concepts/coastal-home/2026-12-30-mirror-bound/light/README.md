# Where the light comes from

Looking into a reflection changed the way sunlight passed through the curtains. A shadow in the kitchen could shift when the renderer skipped a sea reflection, even though the cloth and the sun stood still.

![The old calculation, above, changed the window when the mirror held a frame. Below, the corrected shadow stays in place. Rightmost crops amplify the channel difference sixteen times.](window.webp)

The depth shader measures the angle between the threads and the incoming light. In Three r164 the shadow pass updates the model-view matrix before calling `onBeforeShadow`. The mesh’s normal matrix still describes the previous view. The two possible views here were the reflected camera and the visitor. The [fabric hook](../../../../../assets/js/home-scene/sheer-fabric.mjs) now computes the inverse transpose of the upper 3 × 3 part of that light-space matrix before each shadow draw. It reuses the mesh's own matrix. The opaque fabric uses an ordinary shadow.

## What changed

I repeated the [low crossing view](../README.md) on the RTX 3080 Ti. Both runs loaded the built site. For the first I removed only the new hook assignment in a browser route. I left the second run untouched. The table compares the first held frame against the first redraw within each run. A pixel counts if any colour channel changes by more than two levels. Camera, light, water time and resolution stayed fixed.

| Canvas                    | Pixels before | Pixels after | Peak channel change before | Peak after |
| ------------------------- | ------------: | -----------: | -------------------------: | ---------: |
| [2560 × 1440](frames.csv) |           145 |            0 |                         12 |          1 |
| [3840 × 2160](four-k.csv) |           261 |            0 |                         12 |          0 |

Each run took 16 comparison frames with four facade curtain depth draws per frame. The largest absolute entry error in the normal matrix reached 1.995 after a mirror draw and 0.686 on a hold. It fell to zero for every corrected draw. Across the 32 corrected frames, the largest display change was one level and all reflected colour and depth samples were identical within each run. The existing 90 ms reuse policy stays in place. This comparison covers one still view on one GPU. It does not measure frame rate or justify holding the image longer in motion.

A is the usual redraw and B holds the same reflection. H visits the mirrored scene with direct draws suppressed. L draws it with the curtain objects hidden. H and L use separate colour and depth storage, avoiding the alias in the [earlier probe](../probe/README.md). Before the fix, visiting the meshes without drawing them reproduced the redraw result. Leaving them out reproduced the hold. This narrowed the cause to the state left on the meshes.

## Repeat

Use the local server on port 8080, Playwright Chromium, NumPy and Pillow. The comparison uses Segoe UI on Windows. Run from the site root. The final two commands write the tables and comparison alongside their scripts.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-mirror-bound).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("weave-"+[guid]::NewGuid()))).FullName
node "$env:STUDY/prepare.cjs"
node "$env:STUDY/probe/probes.cjs"
node "$env:STUDY/light/paired-prep.cjs"
$env:OUT="$env:WORK/prior"
node "$env:WORK/paired.cjs" --prior
$env:OUT="$env:WORK/served"
node "$env:WORK/paired.cjs"
$env:OUT="$env:WORK/hprior"
node "$env:WORK/paired.cjs" --4k --prior
$env:OUT="$env:WORK/hserved"
node "$env:WORK/paired.cjs" --4k
python "$env:STUDY/light/report.py" "$env:WORK/prior" "$env:WORK/served"
python "$env:STUDY/light/high.py" "$env:WORK/hprior" "$env:WORK/hserved"
```
