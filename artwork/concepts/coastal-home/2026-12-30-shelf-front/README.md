# Front glass from geometry

All **1,718 sampled addresses**, world positions and derivative roughness values match the native extraction exactly. The largest world-normal error is 1.20e-7. After replacing all 28 optical input values per record, the [lit, dark and response comparisons](metrics.csv) still pass at 1/1024 per linear channel. Their peak errors are 0.0001798, 0.0001770 and 0.0000660 respectively.

The previous [transmission trial](../2026-12-30-shelf-glass/README.md) used recorded WebGL optical inputs. This trial reconstructs them from the qualifying diffuser capture’s [decoded meshes, camera and material bindings](evidence.json). It uses the paired shelf background maps and their negative control unchanged. The replay has no access to per-pixel native optical values while generating its candidate.

## Which surfaces are visible?

The source contains six of the seven transmissive objects. All three with measured foreground hits are present. In the original capture WebGL extracted one object at a time while keeping earlier depth writes. WebGPU reconstructs that ordering with single-sample depth, a second color attachment for normals and roughness, and the recorded main-view sidedness. Each target renders twice and the raw results must agree. Position and normal come from triangles. Roughness includes the derivative of the surface normal. The view direction and remaining coefficients are computed on the CPU from the camera, unit transforms and optical bindings.

| Surface             | Matched samples |
| ------------------- | --------------: |
| Amber bottle        |             305 |
| Olive bottle        |             244 |
| Clear bar glassware |           1,169 |

Reusing the back faces alone matches every address yet puts **1,694** positions beyond the error limit. Comparing coverage counts alone would miss this. Turning off transmission from the back faces in the source background also breaks 113 foreground records.

The infinity pool uses a front-only draw absent from the back-face capture. It has zero foreground records in this view. A camera exposing it would need its main-pass draw, deformed positions, normals, index range, world and view transforms, material bindings and depth state. This trial still uses WebGL’s shelf-off surroundings outside the strip. It tests numerical accuracy for one view, with no performance or full-scene claim.

## Reproduce

Run `python verify.py` beside the saved shelf-glass archive. To rerun on hardware, set EMISSION and OLD as in that archive, and WORK to a fresh external directory. Use the raw shelf-cross opal capture as SOURCE, the raw shelf-glass opal folder as MAPS and the archived shelf-glass scripts as GLASS. CODE points to this folder. The Chromium harness intercepts all requests locally.

```powershell
$run=$env:WORK
node "$code/raster.cjs"
node "$run/raster-run.cjs" $source
node "$glass/build.cjs"
python "$code/fields.py" $source $run $maps
node "$run/front.cjs" $source
$env:WORK=(New-Item -ItemType Directory "$run/backs").FullName
node "$run/raster-run.cjs" $source --backs
python "$code/score.py" $source $run
```

The final scorer alone reads the captured foreground records. Their locations, optical fields and reference color are excluded from the reconstruction.
