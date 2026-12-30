# Before the first step

I pressed Walk while the gate was opening and followed the graphics programs still waiting on the driver. The [previous check](../2026-12-28-gate-links/README.md) could tell when nothing was ready. This one also names each material using the program.

The entry garden's sandstone appeared in all 668 [empty checks](polls.csv) in the multi-room batch. In 213 of them it was the only program left in that queue. This is a place to investigate. The count includes repeated observations of the same wait.

![The first walk in each group. The view down the stairs with the original shader, the lighter one and the original again.](steps.webp)

## Does the bath calculation belong on this stone?

The bath has a shaft of daylight. Its shader returns zero above the aperture. The [lowest point](height.py) of the stone sits 1.98 m above the aperture, so I tried leaving that calculation out of just the garden sandstone program.

| Three visits at a time, in order | Collision meshes | Walk available, median | From first observing sandstone to resolving it, median |
| -------------------------------- | ---------------: | ---------------------: | -----------------------------------------------------: |
| Original, visits 1 to 3          |              861 |                9.215 s |                                                5.174 s |
| Without the bath term            |            1,001 |                7.110 s |                                                4.356 s |
| Original, visits 4 to 6          |            1,001 |                6.690 s |                                                3.948 s |

The first apparent gain didn't hold when I brought the original back. The last two groups have the same collision counts. Reversing the change also changed the run order, so these visits cannot establish a shader speedup in either direction. Keep the current shader. The other question is whether the renderer can share an existing program with the stone before the visitor asks to walk.

## What was timed

The [walks](walks.csv) start with the full-screen request and end when the page enters walking mode. The second interval starts when the compile queue first sees that program. Both include other work, rendering and scheduler delays. Neither measures isolated compile time. Each [program record](owners.csv) lists its observed materials. The numeric program identifiers belong to one page load.

All nine visits used Chromium on the RTX 3080 Ti at 1920 by 1080 with a moving 640 by 360 reflection and the lizard at 1 pm. The worker built the field on every visit. No program resolved twice. I checked the stairs and railings in each group's first picture. A moving camera gives a slightly different view after each walk. The three pictures cannot establish pixel equivalence.

## Repeat

The page on port 8080 supplies the site. [The preparation script](prepare.cjs) instruments the December 29 modules at `3311047ad9` for the browser alone. It uses a read-only proxy on port 4148. Start in a clean external output directory.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-pending"
$env:NODE_PATH = (Resolve-Path node_modules).Path
$env:OUT = Join-Path $env:TEMP "entrance-shaders"
python "$study/height.py"
node "$study/prepare.cjs"
foreach ($name in "current1","current2","current3","outside1","outside2","outside3","current4","current5","current6") {
  node "$env:OUT/trace.cjs" $name
  if ($LASTEXITCODE) { throw "Walk failed" }
}
python "$study/owners.py"
```
