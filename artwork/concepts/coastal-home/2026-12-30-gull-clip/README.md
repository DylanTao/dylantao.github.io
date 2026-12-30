# A rounding difference before projection

**The 17-draw replay now passes.** All 921,600 draw IDs match. The 827,161 supported color samples pass before and after storage, as do all 205,592 complete pixels in each lamp state. The maximum linear RGB error was 0.00008882 before storage and 0.00024414 after storage and resolve. The limit remains 1/1024. This is one saved animation time and camera, before glass, on NVIDIA D3D11. It does not establish speed or portability.

## Where the difference starts

The earlier gull-triangle replay found two overlapping triangles and a depth tie in WebGL. The [stage check](result.json) compares all 2,494 plumage vertices. WebGL2 transform feedback records the original isolated shader and an instrumented copy. Both give the same clip coordinates. WebGPU sends the same skinning and projection arithmetic to flat RGBA32F point outputs. Both probes repeat exactly.

Bind positions agree everywhere. The first differences appear in the weighted sum of the joint transforms. All 109 differences are among the 224 vertices with two active joints. They propagate to 82 local positions, 63 view positions and 61 clip positions. Of the six vertices in the overlap, indices 738 and 756 change clip z and w by 0.0000038147. All three vertices of the opposing triangle agree.

The CPU model starts with the saved bind coordinates, bones and weights. It models a fused multiply-add with a binary64 intermediate rounded to binary32. Rounding the two weighted products separately matches every measured WGSL sum. Fusing the first product with the rounded second product matches every measured GL sum. Fusing the second product instead misses 101 GL vertices. These are numerical matches on the tested inputs. They do not establish a compiler guarantee.

[One change](replay.cjs) applies the first-product expression to every skinned draw, leaving the other weights, projection, depth test and order alone. The [complete replay](corrected.json) is the acceptance check because compiler optimizations can differ between a diagnostic shader and a normal draw. The previous failed experiments remain intact.

## Through a wingbeat

[The moving check](flight.cjs) loads the same Western gull from the site, checks every position, skin index and weight against the captured mesh, and advances the wildlife clock. The camera stays fixed. Every projected vertex is read twice for each backend, and the short and instrumented WebGL shaders must agree.

At one eighth of a second between samples, the palettes and clip coordinates at 3.875 and 4.25 seconds repeated. This [first series](spaced.json) fails the distinct-pose check even though the corrected projection matches. The [closer series](flight.json), at 24 samples per second, has 12 distinct joint palettes and 12 distinct sets of clip coordinates. The original projection differed on 648 of the 29,928 vertex comparisons. The corrected projection matched every one. This measures positions only. The 17-draw colour comparison and [glass calculation](../2026-12-30-glass-rear/README.md) still use one frozen pose.

## Reproduce

Use the same offline inputs as shelf-gull, including NODE_PATH and OLD, with Playwright Chromium and NumPy. GULL points to the shelf-gull run, EDGE to shelf-room-edge, CLIP to shelf-clip, WIDE to shelf-wide and CODE to this folder. Start in an empty external folder. No live capture is involved.

```powershell
$capture="$wide/capture"
$p="$capture/trial/measurement/captures"
node "$code/clip.cjs" $p $clip $gull raw
python "$code/score.py" $p raw $gull
node "$code/replay.cjs" "$gull/normal" corrected
foreach($k in @("identity","coverage","independent","samples")){
  node "corrected/rigged/$k.cjs" $p corrected/rigged
}
python "$code/full.py" $capture corrected $edge --strict
```

Run `node "$code/flight.cjs" $repo $root --check` for the 12 distinct poses. ROOT contains the sibling raw folders `2026-12-30-shelf-wide`, `2026-12-30-shelf-gull` and `2026-12-30-shelf-clip`. Adding `--spaced` checks the earlier data and must exit 1 with the repeated palette. The shader archive OLD is `artwork/concepts/coastal-home/2026-12-30-transmission` under REPO.

Use `python verify.py` for report consistency without the raw files. Only use `--record` in a copy when checking a different capture or device.
