# Two triangles at the same depth

The last gull error is a depth tie in the WebGL replay. Its four samples at flat pixel 201887 select triangles 4244, 4244, 1400, 1400 (one-based). WebGPU selects 1400 in slot zero instead. All other slots agree across the full isolated draw, including all other visible plumage samples. Both triangles cover slot zero and have disjoint index sets.

## Controls

The previous wide capture records four transmission samples and a depth-writing, double-sided LEQUAL draw. Three's non-stencil renderbuffer defaults to DEPTH_COMPONENT24. Exact native attachment bits were not captured. The independent GL control uses DEPTH_COMPONENT24, the GPU control depth24plus. Switching both to explicit 32-bit float leaves every triangle ID unchanged.

[Pair evidence](result.json) records ALWAYS in forward order and NEVER as an internal label for ALWAYS in reverse order. Identical winners between APIs in both orders establish coverage. Changing LESS to LEQUAL changes the GL winner only at slot zero. WebGPU retains 1400 under both tests. This pins the difference to equality at comparison, without claiming a particular arithmetic instruction produced it. The diagnostic uses indexed draws with per-triangle IDs, separate from the native color pass. The color split and ID split coincide.

Explicit projection FMA, invariant output, split projection and fused clip-depth mapping retain the difference. Precombining projection and view also loses slot one. Reverse view-column FMA (precise) restores this pair but [fails overall](disagreements.json) at 621 draw IDs. Applying it to skinned geometry alone still loses one other slot. Both fail the original 921,600-slot identity gate before color scoring. Keep the 15-draw result. A future control could compare post-transform clip coordinates on each backend before rasterization.

## Offline reproduction

Start in an empty folder with the shelf-gull run and shelf-wide capture preserved. Use the same Node, Playwright, NVIDIA D3D11, OLD and NODE_PATH settings as shelf-gull. Code points here, clip to the shelf-clip folder and gull to the shelf-gull run. No live page is loaded.

```powershell
$p="$wide/capture/trial/measurement/captures"
node "$code/prepare.cjs" "$gull/normal" $clip trial
node trial/rigged/runner.cjs $p trial
node "$code/pair.cjs" "$gull/normal" $clip pair
node pair/rigged/runner.cjs $p pair
python "$code/score.py" trial $p pair
foreach($k in @("all","skin")){
  node "$code/reverse.cjs" "$gull/normal" $k $k
  node "$k/rigged/identity.cjs" $p "$k/rigged"
}
python "$code/check.py" "$gull/normal"
```
