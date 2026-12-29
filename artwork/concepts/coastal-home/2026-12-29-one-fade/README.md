# Under the garden path

December 29, 2026 · [W2](../../../../docs/todo.md#w2-speed) and [M3](../../../../docs/todo.md#m3-the-architecture-and-the-gardens) · Windows, Chromium, RTX 3080 Ti, D3D11

## A second fade for one room

At the top of the stair I pressed Walk while the house was still opening. In three of four visits, ten models came in together. The listening room finished uploading its textures a fraction later, then waited for the first picture to fade. The extra change of picture came 846 to 888 ms after the first one.

The house now checks for the other members of the same shader batch while it measures whether the camera is still. It lets the last texture catch up for at most 400 ms. The clock starts with the first prepared model. A room arriving on its own, a held camera frame and reduced motion keep their previous timing.

![Four pairs of walks from the gate toward the sea. The original is at left, the shared fade at right.](stairs.webp)

| At the gate, 1920 × 1080                          | Before | Together |
| ------------------------------------------------- | -----: | -------: |
| Visits with one fade before walking               | 1 of 4 |   4 of 4 |
| First prepared model to first fade, median        |  72 ms |   119 ms |
| First prepared model to last fade, median         | 935 ms |   119 ms |
| Last program ready to last model attached, median | 937 ms |   196 ms |
| Full screen to standing, median                   | 7.00 s |   6.30 s |
| Median of each visit’s longest frame              | 233 ms |   224 ms |

The fourth pair took longer to reach Walk. Compilation alone took 5.07 s in that trial and 3.58 s in the original. Worker times varied too. The repeatable gain here was avoiding a second fade. Every visit loaded all eleven models, kept the 640 × 360 reflection and used the same 1,003 collision meshes and 967,378 collision triangles. No program linked twice. Each walk held W for 1.38 seconds, so the stopping points vary. [Measurements by visit](visits.csv).

## Looking up

The brown underside of the bridge caught my eye in the walks. Three rays upward from the stair hit dressed sandstone. The sloping underside has a vertical normal of −0.851 and the short level piece reads −1. The material used the absolute value of that number to decide where to grow grass.

![Three crops at the same scale, showing soil on the ceiling, a plain stone trial and the fine mineral grain I kept.](grain.webp)

The new ground cover respects the direction of the face. I kept the magnitude for the edges of the beds. The underside picks up a small amount of the stone grain already sampled on the bluff. The cut, clearance and lights are unchanged.

## Repeat the walks

Serve the site at 127.0.0.1 on port 8080. The comparison reads the instrumented scene modules from `f7dc072d2`. Other assets come from the running site. For the original surroundings use a server at that revision. Use a fresh destination for every run.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-one-fade"
$env:OUT = ".jekyll-cache/visual-qa/one-fade-repeat"
foreach ($name in "current1","gather1","gather2","current2","gather3","current3","current4","gather4") {
  node "$study/compare.cjs" $name
  if ($LASTEXITCODE) { throw "Walk failed" }
}
node "$study/summarize.cjs"
```

Raw captures, visit logs, camera positions and the material study are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-one-fade/`. The [Intel entry failure](../2026-12-29-intel-gate/README.md) remains open.
