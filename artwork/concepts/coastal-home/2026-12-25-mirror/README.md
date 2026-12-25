# How often should the sea redraw the cliffs?

A second camera renders the land and house into the sea. Can two frames share that view while the waves keep moving? I tried a 90 ms lifetime for the mirror’s colour and depth, counted from its last successful render.

![The cove in two animated frames with a fixed camera. The cliff silhouette and shoreline stay in place. Waves and a swimming animal move.](water.webp)

The left sample follows a block with a fresh reflection every frame. The right follows a block with reuse enabled. The two screenshots are at different times. I can see the same headland and wet sand in both. Glints and the foam line change, and the animal has moved. These stills cannot establish the motion quality of a fast object in the reflection. Its reflected image can lag by up to 90 ms of animation time.

## Where the work went

![The coast and gate refreshed the mirror in all 60 measured frames at both sizes. The view along the cove refreshed it in 24.](draws.webp)

Only the view across the cove benefited here. The average number of draws per frame fell by 34%. The mirror used 24 captures for 60 frames. The other 36 frames sampled the previous mirror while the surface animation advanced.

| Across the cove, 60 frames per setting | Every frame | Reuse allowed |
| -------------------------------------- | ----------: | ------------: |
| Mean draws for the mirror              |       386.2 |         154.5 |
| Mean draws for everything else         |       298.9 |         298.4 |
| Mean draws overall                     |       685.0 |         452.8 |
| Mean time submitting mirror work       |     10.2 ms |        4.3 ms |
| Median frame interval                  |     48.5 ms |         47 ms |

The gate and default coast view still need work. The shortest interval across their reuse trials was 96 ms, already too late to reuse a frame. The gate still took about 3,900 draws per frame, the coast 4,300. I kept the 90 ms limit. Extending it to cover slow frames would increase the delay for moving objects. The submission times describe JavaScript and driver work on a shared desktop. They do not measure GPU execution or establish a frame rate gain.

## What can share a frame

The camera, its world and projection matrices, layers and mirror dimensions must match. A late model invalidates the mirror. A disabled, interrupted, untimed or failed pass cannot supply a reusable texture. Reuse does not extend the original deadline. [Tests](../../../../test/coastal-sea-reflection.test.mjs) cover those cases. The main water shader, wave update and lighting are unchanged.

## Repeat the check

I used Chromium with ANGLE D3D11 on an RTX 3080 Ti and the Docker site on port 8080. The standard run used 1280 × 800 with a 384 px mirror. The low run used 1080 × 675 with a 257 px mirror and an additional camera looking along the shore. Each view ran four 30-frame blocks, A B B A, with five frames to settle before each. A omits the timestamp. B supplies the animation timestamp on consecutive moving frames. No sampled frame reported pending shader jobs. [The table](draws.csv) covers all 600 frames.

Use the commit that introduced this directory on `work/walk-1225`, with its controller from `e425f043b`. The [probe](probe.json) patches only served modules, adds the controller argument in memory, verifies the environment received the call, and counts draws around the mirror. The [summary](summarize.mjs) cross-checks the recorded draws against the reflection module’s own counters. The [standard](steps.json) and [low](smaller.json) runs use the same branch’s models and scripts.

```powershell
$dir = "artwork/concepts/coastal-home/2026-12-25-mirror"
$out = ".jekyll-cache/visual-qa/mirror-1225"
New-Item -ItemType Directory -Path $out -Force | Out-Null
$env:SITE_ROOT = (Get-Location).Path
$options = @("--base=http://127.0.0.1:8080/", "--visitor", "--clock=2026-12-24T13:00:00-08:00", "--live", "--live-paths=assets/js/home-scene,assets/models/home", "--storage=sirui-scene-avatar=lizard", "--patch=$dir/probe.json")
node bin/lab_scene.cjs "$out/bench" @options --w=1280 --h=800 --quality=standard "--actions=@$dir/steps.json" > "$out/bench.log"
node bin/lab_scene.cjs "$out/small" @options --w=1080 --h=675 --quality=low "--actions=@$dir/smaller.json" > "$out/small.log"
node "$dir/summarize.mjs" "$out/bench.log" "$out/small.log" "$out/draws.svg"
```

The full-size frames and logs stay on the PC in `C:/dev/site-takeover-worktrees/tools/out/20261225-mirror/`.
