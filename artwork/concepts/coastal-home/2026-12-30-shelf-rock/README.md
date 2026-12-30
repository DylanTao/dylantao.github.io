# How far the room can reach with the current shadow map

**The thirteen complete draws pass.** Honed travertine adds 24,826 shaded sample slots and 6,201 complete pixels. The independent rerender matches all 921,600 native ownership slots. All 660,542 supported samples are within 1/1024 before and after half storage. The 164,072 complete pixels pass both lamp states, with a maximum error of 0.00012207. The existing twelve draws retain their previous coverage. See [whole-draw results](confirmed.json).

The twelve-material room leaves 72,529 incomplete pixels out of 230,400. The two largest unshaded surfaces are warm cut stone and golden coastal sandstone. The next materials tested here are warm cut stone, the neighbouring travertine paving and the upper library's honed travertine. Together those three surfaces represent 176,192 native sample slots.

The [expanded test](result.json) fails. Of 76,228 cut-stone samples with available shadow input, 71,810 miss the linear RGB bound. Of 13,973 paving samples, 11,829 miss it. The unguarded control hits missing-depth sentinels in 15,037 pixels. Another 20,722 resolved pixels exceed the color bound even with the guard in place. Enlarging the shadow rectangle alone cannot fix the discrepancy. First compare the actual draw's interpolated vertex color, native material uniforms, bump normal and installed lighting independently. Preserve the full-draw exclusion for both exterior surfaces until their inputs are complete. These tests cover the captured camera before glass. They establish neither a live change nor a speed result.

## Coverage and controls

Decoded positions and index streams must match the native capture byte-for-byte before this run can start. Warm cut stone and paving include authored RGB vertex colours. The shader keeps their coloration, world-space grain, pore filtering and derivative relief. Honed travertine takes the plain rough surface branch in the existing material selector. Its name matches the roughness rule but contains no “stone” substring. It does not receive the paving pattern.

The directional light covers 2048² texels. The saved rectangle begins at (1216, 1280) and spans 832 × 512 texels. Full-draw geometric preflight puts the two terrace materials as far left as x=1181, including the 4 × 4 tap footprint. Among the camera-clipped triangles, 0/18 cut-stone and 88/104 paving triangles are entirely covered. Honed travertine has 376/376 triangles covered.

The split depends only on the available shadow input. Two coordinate passes record the unmasked shadow texel at each visible sample. A second check on CPU requires all sixteen taps plus a one-texel guard. The GPU's coverage output must equal this mask applied to the original WebGL draw IDs. Every previously supported slot is required to remain present. A separate pass omits the guard and returns a bright sentinel if the shader reads outside the rectangle. No measured color determines what to shade. The wider test does not claim to cover unseen stone or the full renderer.

## Reproduction

Run `python verify.py` to check the internal consistency of both results. Use the same raw EDGE (wider capture), ROOM (original room study), CLIP (forward skin replay), REPO (models), OLD (transmission shader archive) and Playwright setup as the previous room studies. CODE points to this archive. Run from a fresh external folder. Browser documents are intercepted locally.

```powershell
$env:NODE_PATH="$repo/node_modules"
$env:OLD="$old"
$p="$edge/trial/measurement/captures"
node "$code/prepare.cjs" $edge $room work
node work/assets.cjs $repo $edge work
node work/build.cjs $edge work/expanded expanded
python work/preflight.py $edge work
node work/build.cjs $edge work/supported supported
node work/supported/variants.cjs work/supported
Copy-Item -LiteralPath "$clip/raw/rig.json" -Destination work/rig.json
node "$clip/study/attach.cjs" work work
node "$code/extra.cjs" work/rigged
foreach($name in @("identity","coverage","x","y","independent","samples","unbound")){
    node "work/rigged/$name.cjs" $p work/rigged
}
python "$code/score.py" $edge work
# Adding --strict above deliberately returns nonzero for the failed terrace experiment.

New-Item -ItemType Directory confirmed | Out-Null
foreach($k in @("lights.wgsl","draw.wgsl","stone.wgsl","assets.json","preflight.json","rig.json")){
    Copy-Item -LiteralPath work/$k -Destination confirmed
}
(Get-Content work/build.cjs -Raw).Replace("g.covered||['cut','paving'].includes(g.group)","g.covered") | Set-Content confirmed/build.cjs -Encoding utf8NoBOM
node confirmed/build.cjs $edge confirmed/supported supported
node confirmed/supported/variants.cjs confirmed/supported
node "$clip/study/attach.cjs" confirmed confirmed
node "$code/extra.cjs" confirmed/rigged
foreach($name in @("identity","coverage","independent","samples")){
    node "confirmed/rigged/$name.cjs" $p confirmed/rigged
}
python "$code/confirmed.py" $edge confirmed --strict
```

For a complete future comparison, capture the same directional map from x=1152, y=1280 with width 896 and height 512, preserving the old overlap. This costs 128 KiB extra uncompressed. Re-run both native controls and compare matrices and overlap bytes before attributing changes to materials.
