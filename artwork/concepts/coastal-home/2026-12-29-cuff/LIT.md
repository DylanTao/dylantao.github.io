# What the cuff change looks like

![On the left, green skin pokes through the dark shirt. The right column shows the revised weights. The top is the gym tripod at the top of a pull-up. The two closer rows show the top and partway down.](lit.png)

The left column uses the shipped lizard GLB. The right uses the [0.11 transfer](cuff.mjs) on 2,241 shirt vertices. At the tripod the change is small. Look just inside both elbows, below the hands. The same sawtooth shape is easier to see in the middle row. The bottom row shows the smaller defect during the descent. Every crop keeps the original pixel scale.

[Chromium WebGL results](lit.json) come from the delivered lizard and opaque gym meshes under a hemisphere light and two studio lights. Each pose releases the rig, advances the idle clip, then reapplies the pull-up. All 22 camera positions agree with the [CPU study](../2026-12-29-shoulder/views.csv) to the recorded four decimal places. Each render uses the same camera and pose for the original, changed and restored weights. All restored lit pixels match exactly.

| Pose and camera                    | Pixels changing by more than two RGB codes | Skin becoming shirt | Shirt becoming skin |
| ---------------------------------- | -----------------------------------------: | ------------------: | ------------------: |
| Top, tripod                        |                                        370 |                  33 |                   0 |
| Top, elbow inspection              |                                      3,422 |                 950 |                   0 |
| Descent at 0.625, tripod           |                                        374 |                   4 |                   0 |
| Descent at 0.625, elbow inspection |                                      2,667 |                  83 |                   0 |

A separate antialiased material pass labels body skin and shirt. It sees green spikes connected to the arm at both inspection poses. It found no completely enclosed skin islands in either version. The numbers above measure changes in visible coverage, which include normal movement of the cuff edge. Some other poses expose a little more skin. The largest increase was 127 shirt pixels becoming skin at inspection phase 0.75, with 29 switching back. At the tripod that phase changes five shirt pixels to skin and two the other way.

The two inspection poses favor the correction. Its effect on the tripod is subtle. These isolated stills exclude the site's postprocessing, additional animated props and moving camera.

## Reproduce

Use Node and the installed Playwright Chromium from the repository root. Set `STUDY` to this folder and `OUT` to a fresh scratch directory. All asset requests are fulfilled locally. [The first script](lit.cjs) writes the full frames, material controls and measurements. [The second](pair.cjs) makes the paired crops.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
node "$env:STUDY/lit.cjs" "$env:OUT"
node "$env:STUDY/pair.cjs" "$env:OUT"
```
