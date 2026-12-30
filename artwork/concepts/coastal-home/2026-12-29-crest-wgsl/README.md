# The water follows the stone

The revised film reaches farther into the scalloped edge. The [earlier replay](../2026-12-29-film-wgsl/README.md) showed 11,451 exposed pixels. In the same 384 × 384 view, 12,089 now contribute to the picture. Using the old texture coordinates on the new depth map leaves a spurious pale streak along the stone.

![The reference, an old texture-coordinate control with a bright seam, and the corrected shader](extent.png)

[The geometry check](geometry.mjs) compared a fresh native decode and rim fit with GPU readback. All 128 positions, 372 indices, the world transform and 8,192 depth bytes agreed. Each pool has 62 upward triangles, 64 boundary edges and 61 shared edges. Its furthest vertices are within the expanded 1.18 texture radius. [Geometry fingerprints](geometry.json) identify the tested inputs.

[Both replays](replay.mjs) use those inputs. Only the texture coordinate divisor changes. Across four phases, both coverage and exposure masks matched WebGL exactly. The [1.00 control](stale.csv) missed 5,830 to 5,862 exposed samples per phase by more than 1/1024. The [1.18 replay](crest.csv) passed all 48 original checks. Only 34 of 48,356 exposed samples differed at all. Maximum blended error was 1/4096 and maximum reflected radiance error was 1/16384. After 700 ms, 11,452 reflected samples changed by more than 1/1024.

This tests both meshes and map channels but only the larger pool in view. The same fixed December light, camera, device, injected clocks, shared background and prefiltered environment limitations apply. This does not cover ocean reflection or performance.

## Reproduce

Run `python verify.py` for archived checks. Follow the [film study's prerequisites](../2026-12-29-film-wgsl/README.md) with the new rim geometry and baked depth map served on port 8080. Run from the site root. Use a fresh external folder so the first study stays intact.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-crest-wgsl).Path
$env:FILM=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-film-wgsl).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("crest-"+[guid]::NewGuid()))).FullName
$env:OUT="$env:WORK/raw-approach"
node "$env:FILM/capture.cjs"
node "$env:WORK/still.cjs"
node "$env:FILM/prepare.cjs"
node "$env:STUDY/replay.mjs"
python "$env:FILM/measure.py" crest
python "$env:FILM/measure.py" stale
python "$env:STUDY/verify.py" "$env:WORK"
python "$env:STUDY/plot.py"
```
