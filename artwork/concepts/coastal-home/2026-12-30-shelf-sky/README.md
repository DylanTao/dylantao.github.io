# The two sides of a 4 mm light strip

We reconstructed all 638 unlit diffuser samples within 1/1024 of WebGL. Peak linear RGB error was 0.00001484. At all 64 pixels covered only by the diffuser, the simulated half-float storage and resolve reproduced the shelf-off reference exactly. **The shelf-on test still missed two of 64 pixels**, both by 0.001953125 at most. Retain the existing renderer.

The [camera and input check](parity.py) found eight reordered draws among 253. Matching the draw metadata, geometry and index bytes removed all 81,186 raw ID differences. The earlier and current camera, compiled shelf shaders, active uniforms, four 32-bit unlit sample buffers, five opaque controls, three independent direct-light channels and final image matched. Both runs use the same [probe inputs](../2026-12-30-shelf-probes/probes.json). The old 205/1,718 affected glass values, two outside-strip discrepancies with the skinned gull and all 104 scoped pass checks remain unchanged.

- [The analytic box](analytic.csv) missed 32 unlit pixels after adding the prefiltered sky and sun. All sampled sun paths were shadowed. The nearest PCF depth comparison was 0.1988 from its threshold.
- [A WGSL face pass](faces.csv) found 23 samples where the opposite broad face won depth testing. Treating all 360 nominal side contacts as side faces gave those 23 the wrong lighting. The final split was 301 horizontal and 337 vertical. Correcting the face left 27 misses.
- [Transporting more precision](precision.csv) split the original line integral into integer and fractional parts before half storage. All 638 samples and all 259 isolated diffuser contributions pass. The earlier half-format diagnostic lost up to 0.00778 before adding indirect light.

The calculation uses actual geometry and a WebGPU depth pass, the independently relit cache, the environment and packed directional shadow textures bound on the native draw, and CPU lighting arithmetic. It never uses the expected shelf colors to compute predicted radiance. This still depends on WebGL-generated lighting inputs. It reconstructs only the diffuser. The 195 mixed pixels need their other materials. No frame-time or full-scene conclusion follows.

Rows ending in `_full` under the probes prefix intentionally compare the raw floating mean to the native half resolve. They still fail. The `candidate_` rows include storage before averaging. The CPU resolve control itself misses one of 230,400 native dark pixels, outside the fully covered set. The next test should run the exported independent samples through actual four-sample hardware resolve with emission added before storage.

## Reproduce

Follow [the original shelf setup](../2026-12-30-shelf-surface/README.md) in a fresh external WORK. Use SURFACE for that script folder, PROBE for the following probe folder and CODE for this one. PREVIOUS remains the sample-mask archive. Keep a copy of the old capture as ORIGINAL for the optional comparison.

```powershell
node "$env:PREVIOUS/calibrate.cjs" --boolean
node "$env:CODE/build.cjs"
node "$env:WORK/map.cjs"
$p="$env:OUT/captures"
python "$env:STABLE/report.py" $p
node "$env:SURFACE/ids.cjs" $p
node "$env:SURFACE/math.cjs" $p
node "$env:CODE/record.cjs" $p
node "$env:CODE/faces.cjs" $p
node "$env:PROBE/probe.mjs" $p "$env:OUT/probes.json"
Set-Location "$env:OUT"
python -B "$env:CODE/parity.py" "$env:ORIGINAL" $p
python -B "$env:CODE/sky.py" $p "$env:SURFACE" probes.json "$env:PROBE" --faces --precise --strict
```

The last step writes sky.csv and candidate.npy before reporting the failure. Omit both --faces and --precise to reproduce the first control. Supply --faces alone to reproduce the second. The optional record pass preserves a rejected front-facing-only diagnostic that cannot select the final face. The faces pass uses the original depth buffer rules instead.
