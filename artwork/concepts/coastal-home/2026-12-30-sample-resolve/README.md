# The shelf resolves in WebGPU

I replaced the four-sample storage and resolve from the [bar glassware experiment](../2026-12-30-sample-mask/README.md). Both the shelf-off and shelf-on images match their native WebGL controls byte for byte, including the 49 highlights that failed when I added emission after resolve.

[The shader](store.wgsl) reads the four unrounded shelf-off samples and the coverage mask from the independently rasterized strip. A full-screen triangle runs at sample frequency. Each covered sample receives the actual lamp emission before being written to a four-sample RGBA16F attachment. WebGPU resolves that attachment into a single-sample texture. The trial uses hardware storage first, then repeats with explicit rounding toward zero as a control. The shader never reads a lit reference image.

| Comparison                                    |        Observations | Largest absolute linear error |
| --------------------------------------------- | ------------------: | ----------------------------: |
| Opaque background, lamp off and on separately | 230,400 pixels each |                             0 |
| Repeat and return to lamp off                 | 230,400 pixels each |                             0 |
| Including the rear glass surfaces             |      230,400 pixels |                     0.0001221 |
| Foreground transmission                       |        1,718 values |                     0.0001798 |

The two storage methods produced [identical results](metrics.csv). After adding the existing rear-surface contribution, the half-precision upload matched the previous pipeline exactly. A fresh foreground run passed the same 1/1024 limit. The 1,040 source checks and 205 foreground values affected by the lamp come from the unchanged source capture.

On this RTX 3080 Ti, native storage suffices. The remaining dependency is the WebGL sample data for the shelf-off scene, including all the other materials and lighting. This offline comparison used readbacks between stages. It does not establish frame time or a complete WebGPU scene.

## Reproduce

Run `python verify.py` for the [archived controls and hashes](evidence.json). To repeat the GPU passes, use the raw captures from the linked experiment, including its coverage, rear contribution and combined image. Set CAPTURES to that directory. Use a separate empty output directory. The Playwright harness serves a blank page from memory.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:OLD=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-transmission).Path
$code=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-sample-resolve).Path
$out=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("resolve-"+[guid]::NewGuid()))).FullName
node "$code/trial.cjs" $env:CAPTURES $out
node "$code/front.cjs" $env:CAPTURES $out
python "$code/measure.py" $env:CAPTURES $out
python "$code/verify.py" $out
```
