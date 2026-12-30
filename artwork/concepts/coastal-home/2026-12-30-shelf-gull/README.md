# Gull shading in the wide room

**The 17-draw experiment fails.** This branch starts at the verified 15-draw terrace test. [A parallel run](../2026-12-30-shelf-plaster/README.md) reaches 27 draws without attempting bird color. This is one fixed 640 by 360 pose of a moving gull at three seconds in the earlier shelf-wide capture. It does not test motion or cost.

The GLB contributes skin weights, vertices, normals, colors and the standard material. The [pose check](pose.json) and [shadow bounds](preflight.json) run before color testing. WGSL skins the mesh and its normals on the GPU and shades the wildlife using scene lighting outside the installed room lights. All 921,600 draw IDs match. All 811,908 previously supported slots stay within 1/1024 in linear RGB. No reference colors enter the shader.

Normalizing transformed vertex normals before interpolation, as Three does, cuts 970 failing slots to one. The smaller draw passes all 79 samples. On the other, 15,173 of 15,174 pass. The maximum error is 0.0477404 before storage and 0.0476074 after storage. One of 205,592 complete pixels fails in both lamp states by 0.0119629. Both states repeat exactly.

At flat pixel 201887, all four samples belong to the same draw. Native has two identical pairs. WebGPU assigns the first slot to the second color, leaving a three-to-one split. [Scores and the four RGB pairs](normal.json) suggest a difference at an internal triangle edge. Draw IDs cannot prove that. Explicit multiply-add variants for weights, transform, both, and separating the skinned transform leave the same count and peak. The [triangle replay](tie/README.md) found a depth tie. The full frame still fails the original test.

## Replay

Set CLIP to the archived 2026-12-30-shelf-clip directory that contains rig.mjs and gl.cjs.

Use the shelf-wide reproduction through the end of the work directory generation. Keep its absolute paths, runtime and dependency settings, including OLD and NODE_PATH. Set wide to that run, code to this folder and start in a new empty directory. No site launch is needed.

```powershell
$capture="$wide/capture"
$p="$capture/trial/measurement/captures"
node "$code/prepare.cjs" $wide $clip work
node work/rig.mjs $repo $capture work
node work/build.cjs $capture work/expanded expanded
python work/preflight.py $capture work
foreach($k in @("plain","normal")){
  node "$code/patch.cjs" $wide $clip work $k
  node work/build.cjs $capture work/supported supported
  node work/supported/variants.cjs work/supported
  node work/attach.cjs work work
  node "$rock/study/extra.cjs" work/rigged
  node "$sky/study/late.cjs" work $k
  node "$k/rigged/samples.cjs" $p "$k/rigged"
}
foreach($k in @("weighted","matrix","combined","separate")){
  node "$code/vary.cjs" normal $k $k
  node "$k/rigged/samples.cjs" $p "$k/rigged"
}
foreach($k in @("identity","coverage","independent")){
  node "normal/rigged/$k.cjs" $p normal/rigged
}
python "$code/score.py" $capture normal $edge
python "$code/score.py" $capture normal $edge --strict
```

The first score command verifies the recorded outcome on the original inputs. The strict command must fail on those inputs. Use --record only on a disposable copy to retain a different run.
