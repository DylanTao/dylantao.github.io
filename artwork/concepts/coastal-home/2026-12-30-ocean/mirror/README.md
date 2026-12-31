# A second camera on the water

Does a fresh WebGPU reflection supply enough information for this moving view? This is a partial-scene control. It keeps all eleven matched cliff surfaces and both sand draws, with their original transforms, lighting and shadows. It shares their geometry, the sky dome and lighting tables with the main view. It reflects the camera across the sea, widens its lens and clips geometry at the water plane. The reflection stays on the GPU through the ocean draw. The ocean looks up radiance through linear filtering and depth through nearest sampling.

Buildings, vegetation, distant terrain meshes, animals and translucent overlays outside that set are absent. These categories describe omissions, not per-pixel native ownership. Native depth alone cannot identify the missing draw. The reflected dome follows the real mirror mode, which suppresses its far-land march and sun disc. The moon and atmosphere remain. No native mirror color, mirror depth, or diagnostic pixels go into rendering.

## Observations

| Five distinct poses                           |        1280 × 720 |         1920 × 1080 |
| --------------------------------------------- | ----------------: | ------------------: |
| Reflection size                               |         384 × 384 |           640 × 360 |
| Mirror pixels where WebGL alone hit geometry  |           206,819 |             323,185 |
| Mirror pixels where WebGPU alone hit geometry |                 0 |                   0 |
| Unequal mirror depths                         |           549,240 |             858,101 |
| Mirror RGB above the limit                    | 216,243 / 737,280 | 337,991 / 1,152,000 |
| Ocean RGB above the limit                     |  13,907 / 373,629 |    31,189 / 840,597 |
| Ocean peak error                              |          0.028973 |            0.034520 |

The full comparison fails. At 1080p the native sky probe separates contributions from transparent draws. At equal depth, 794 of 168,727 sky samples missed immediately after the dome, with a peak error of 0.004151. Later layers raised those figures to 839 and 0.135621. Of 123,652 matching-depth rock samples, one missed after the dome and 1,246 missed after the later layers. All 1,520 matching-depth sand samples stayed within the limit. The next geometric question is which objects occupy the 323,185 rays where only the native renderer hit geometry.

The 720p depth-stencil request left all 30 outputs byte-identical to the first attempt. At 1080p, 531,603 depth values in that variant fell outside the 24-bit fixed-point grid. A mismatch in stored depth therefore does not prove a missing surface. The WebGPU repeat matched all five buffers at both sizes. At 1080p four samples in the native sky changed by a single half-float step on repeat. Its final ocean was repeatable.

[The recorded comparison](results.json) retains full-frame failures, intermediate counts and the two-resolution shader digests. The nominal attachment bytes assume four bytes per depth sample. Physical depth-stencil storage depends on the adapter.

## Reproduce

From the site root, use the preceding ocean host with the same Node 24, hardware Chromium and native inputs. Set `$study` to the parent directory of this folder. If the ocean surface module lives separately, set `$env:SURFACE_FILE` to its full path. Set the external origin to the shared prefix of the flight, shore-fill, beach-check, ocean-gl, ocean-check, ocean-gpu and ocean-bed folders. The score needs NumPy, the six native frames per size from the original material, and the earlier beach run. Use the parent study’s legacy native capture if the current site material has changed. Use fresh output names.

```powershell
$r = "C:/scratch/2026-12-30"
$m = "$study/mirror"
$out = "$r-ocean-mirror"
New-Item -ItemType Directory -Force -Path $out
node "$m/run.cjs" $r "$r-shore-fill/native2" 2 "$out/first2" lit --witness
python -B "$m/score.py" $r first 2
foreach ($n in 2,3) {
  node "$m/run.cjs" $r "$r-shore-fill/native$n" $n "$out/packed$n" lit --witness --d24
  python -B "$m/score.py" $r packed $n
}
python -B "$m/isolate.py" $r packed3
```

Add `--prepare` for CPU-only shader and input assembly. Omit `--witness` to skip the optional mirror readback and its diagnostic compute pass. The score needs that readback. The first variant requests depth24plus, which can use floating point depth. The second requests depth24plus-stencil8 and samples only the depth aspect. Stencil never affects the draw. Neither variant rounds values in the comparison. The ocean shader is unchanged between them.

## Read the results

The score exits nonzero on any real miss. These experiments have expected misses, so run both sizes before interpreting the results. It verifies all main-view depths, IDs, non-ocean colors, input hashes and repeated views. It tests every channel of linear RGB with the original 1/1024 limit and reports the largest channel error per pixel. Totals marked distinct cover poses 1 through 5. Pose 6 repeats pose 1. Native repeat checks are listed separately and never waived.

Sky, rocks and sand in the mirror score mean candidate classes at _exactly equal_ native and replay depth. Native-only means a reflected ray hit an object in native but only sky in the replay. Nearer depths are reported for each side. The full-frame score includes every class.

The extra 1080p diagnostic needs the native sky3 probe. It checks identical final hashes against native3 and compares the candidate both immediately after the dome and after later non-depth-writing draws. It asserts that the dome leaves every previously covered pixel unchanged. These intermediate comparisons isolate causes, while the gate stays on the full result.
