# From the shelf to the front of the glass

The corrected [six-draw shelf](../2026-12-30-shelf-cross/README.md) now supplies its own lit and unlit pixels to the WebGPU transmission test. All 1,718 foreground records pass the earlier 1/1024 linear-channel limit in both states. The [lamp response](scores.csv) peaks at 0.0000660 error. Omitting the rear optical path fails 113 records. The light measurably affects 205 records, exceeding the required 100.

| Comparison                             |   Count | Peak error |
| -------------------------------------- | ------: | ---------: |
| Shelf pixels, on or off                |     259 |          0 |
| Lit background before texture upload   | 230,400 | 0.00012970 |
| Lit background after half conversion   | 230,400 | 0.00012207 |
| Lit foreground transmission            |   1,718 | 0.00017978 |
| Unlit foreground transmission          |   1,718 | 0.00017697 |
| Foreground with rear response disabled |   1,718 | 0.00277993 |

## Evidence boundary

The changing pixels come from the difference between independent WebGPU hardware resolves. At those addresses, neither native lamp state has overlapping rear glass. Both maps use the independently shaded values directly. Elsewhere the shelf-off WebGL background stays fixed. The earlier [back-face shader](../2026-12-30-emission/behind.wgsl) now receives the resolved difference. Its direct light term is disabled to avoid counting that light twice. The rear optical contribution is added to the shelf-off background. WebGPU rebuilds the texture levels and computes front transmission from the recorded optical fields. Before replay, the script clears the reference colors in the field data. No native shelf-on map, reference transmission or expected color enters the candidate.

The scope is one 640 × 360 capture on the hardware and scene revision recorded in the preceding study. This result still depends on the shelf-off environment and front surface inputs. It says nothing about full-frame speed or a replacement for the scene renderer.

## Controls

The [ash capture](first.json) **fails** the retained byte-exact full-frame check. The instrumented full image and the return to that mode each differ from the original at 15 channels over 11 foreground pixels, with a peak of 1.49e-8. Scene restoration, dark repeat and depth pass. The [separate diffuser capture](second.json) passes all corresponding exact controls, including full color, depth and the 104 scoped source checks. No threshold changed.

The six [draws](pair.json) match by actual slot, object and mesh, even though the diffuser draw index changes. Both captures have identical camera matrices, material parameters apart from diagnostic uniforms, source textures, ten-level on and off backgrounds, optical records and comparison outputs. Geometry elsewhere may differ in draw order. The two captures share a score table. The second is the qualifying result.

## Reproduce

Run `python verify.py` to check the saved evidence. For offline GPU replay use the preceding shelf-cross raw run as PRIOR, including both captures and the independent lit and dark renders. OLD points to the transmission archive and EMISSION to the emission archive. CODE points here. Use an empty external folder as ROOT. Set `$env:OLD` and `$env:EMISSION` to the absolute paths of the [transmission](../2026-12-30-transmission/README.md) and [emission](../2026-12-30-emission/README.md) folders. Node must resolve Playwright, and Python needs NumPy. The browser intercepts every request locally.

```powershell
foreach($source in @("trial/measurement","opal")){
    $env:WORK=$root
    if($source -eq "opal"){$env:WORK=(New-Item -ItemType Directory "$root/opal").FullName}
    $dir=$env:WORK
    $p="$prior/$source/captures"
    node "$code/build.cjs"
    python "$code/assemble.py" $prior $dir $source
    node "$dir/rear.cjs" $p --rear
    python "$code/assemble.py" $prior $dir $source --rear
    node "$dir/front.cjs" $p
    python "$code/score.py" $prior $dir $source
}
python "$code/pair.py" $prior $root
```

The first score command writes its evidence and exits nonzero at the image check. Run the second independently. Both hardware stages internally check exact repeats. The comparison script also checks the camera, geometry, all changed slots, stored optical fields and output hashes.
