# The deeper end of the pool

The sand ends abruptly against the rock under the water. The measured bed now extends to 78 mm. A gradual tint and up to 0.245 extra opacity from 18 to 74 mm soften the join and leave the shallow margin visible.

![Native film, uncorrected depth transition, and matching WebGPU film at the same instant](cover.png)

[The replay](replay.mjs) uses the [original camera and shader harness](../2026-12-29-film-wgsl/README.md) and [fitted rim checks](../2026-12-29-crest-wgsl/README.md). Both masks match WebGL in all four phases. Only 31 of 48,356 exposed samples differ at all. [Maximum blended error](matched.csv) was 1/4096 and reflected radiance error was at most 1/16384. All 48 original checks passed. After 700 ms, 11,436 of 12,089 exposed samples changed colour by more than 1/1024. [Omitting the new tint and opacity](untinted.csv) on the same 78 mm map made 8,178 to 8,188 visible samples per phase miss that tolerance.

[Shader sources](sources.json) preserve both fragment additions with the 1.18 multiplier resolved, plus hashes of the served modules and decoded depths. The final bed capped at 31 mm reproduces the earlier bed byte for byte. [Native geometry](geometry.json) matches the capture on both rings. Only the larger pool is in view. The same fixed light, camera, prefiltered environment and shared underlay apply. Ocean reflection and frame cost remain separate tests.

## Reproduce

Run `python verify.py` for archived checks. From the final site root, use the [film prerequisites](../2026-12-29-film-wgsl/README.md) and port 8080. Run the following setup with a fresh external folder for each case.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-deep-wgsl).Path
$env:FILM=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-film-wgsl).Path
$env:CREST=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-crest-wgsl).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("pool-"+[guid]::NewGuid()))).FullName
$env:OUT="$env:WORK/raw-approach"
node "$env:FILM/capture.cjs"
node "$env:FILM/prepare.cjs"
```

For the final 78 mm film, run the live capture.

```powershell
node "$env:STUDY/sources.mjs"
node "$env:WORK/still.cjs"
node "$env:STUDY/replay.mjs"
python "$env:FILM/measure.py" matched
python "$env:FILM/measure.py" untinted
python "$env:STUDY/verify.py" "$env:WORK"
python "$env:STUDY/plot.py"
```

For the 31 mm crest, repeat setup in a second folder. [The source helper](sources.mjs) reconstructs the previous shader and bed for the lab browser alone. The reported crest numbers came from the original served version. I checked the reconstruction against that capture's geometry and depth bytes and checked the fragment source against the original served text. This alternate browser route has not been timed or used for the reported captures.

```powershell
node "$env:STUDY/sources.mjs" --crest
node "$env:WORK/crest-still.cjs"
node "$env:WORK/original/replay.mjs"
python "$env:FILM/measure.py" crest
python "$env:FILM/measure.py" stale
python "$env:CREST/verify.py" "$env:WORK"
```
