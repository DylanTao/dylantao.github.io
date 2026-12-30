# A gull, two handrail samples and the order of operations

**All 921,600 opaque draw IDs now match the original WebGL capture.** The two missing handrail samples return with a peak linear RGB error of 3.73 × 10⁻⁹. Both APIs used the original forward projection. The change was to animate skinned geometry in the vertex shader, as Three.js did during capture.

## What isolated the cause

The wider room capture saved a posed position array for each animal using Three.js on the CPU. The site draws vertices from bind positions, joint indices, skin weights and bone matrices on the GPU. Near the handrail a tiny difference can reverse which triangle is closest.

We rendered the whole saved scene offline in Chromium with NVIDIA D3D11. The [WebGL2 control](gl.cjs) independently uploads the saved geometry, reproduces four-sample coverage masks using the original complementary erases and compares its IDs to all four native planes. This separate renderer reproduced precisely the same two omissions before any WebGPU conversion. Each GPU pass requires an exact repeat.

| Geometry and depth conversion                                                          | Wrong sample IDs |
| -------------------------------------------------------------------------------------- | ---------------: |
| Saved posed positions, WebGL2                                                          |                2 |
| Saved posed positions, WGSL standard, distributed half, FMA, dot product or difference |           2 each |
| Folded forward projection, host or shader                                              |       1,111 each |
| Divide before normalizing clip depth                                                   |              846 |
| GPU rig and original forward projection, WebGL2                                        |                0 |
| GPU rig and original forward projection, WebGPU                                        |                0 |

[Rig preparation](rig.mjs) decodes the delivered wildlife assets, advances the authored animation to the recorded three seconds and associates the four skinned draws by mesh name and view transform. The shelf emitter's identity model matrix gives an unrounded camera view. The two visible gull meshes need no root adjustment. Their CPU pose recreates all 9,372 saved scalar coordinates byte-for-byte. Wind is not recorded. For the two pelicans, the recorded camera-relative model matrix supplies the root transform. Each reconstructed pelican has one CPU scalar different by 7.45 × 10⁻⁹. Neither has visible samples. All four index arrays match. The [WGSL path](skin.wgsl) uses the same four-influence rule on every skinned draw. It never reads native color or coverage to choose an owner.

## Lighting result

The material mask comes from the native IDs. A separate GPU coverage pass must agree with it on every slot before scoring. Missing samples count as failures. All 635,716 supported samples across twelve opaque draws meet the original 1/1024 linear-channel bound. The largest error is 0.00007579 before and 0.00024414 after half storage. The 157,871 complete pixels resolve within 0.00012207 in both lamp states. Other draws contribute occlusion only. These are results for a single fixed camera, upstream of glass. They do not establish whole-scene parity, other camera angles or speed.

## Reproduce

Run `python verify.py` to check the [archived counts and hashes](result.json). For the offscreen replay set CODE to this folder, REPO to the matching checkout, EDGE to the wider raw room run including trial/measurement/captures, supported and assets.json, and RUN to a fresh external directory. Use the original pinned wildlife assets and helpers, Node with Playwright, Chromium, Python and NumPy. OLD points to the transmission shader archive with mip.wgsl. This path has no live scene or network dependency. The browser intercepts its empty document locally.

```powershell
$env:NODE_PATH="$repo/node_modules"
$env:OLD="$old"
$p="$edge/trial/measurement/captures"
node "$code/rig.mjs" $repo $edge $run
node "$code/run.cjs" $edge $run gl animated standard fold distributed fma dot difference row divide
node "$code/attach.cjs" $edge $run
foreach($name in @("identity","coverage","samples","independent")){
    node "$run/rigged/$name.cjs" $p "$run/rigged"
}
python "$code/score.py" $edge $run
```

The scorer checks the full native draw ownership, repeatability, lighting thresholds and archived input and output hashes. Use `--record` on a separate copy for another machine. The original failed controls remain in the report.
