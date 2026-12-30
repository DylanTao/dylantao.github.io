# The brass in front of the shelf

All 12 brass samples met the linear 1/1024 bound. The peak unrounded difference was 2.98e-8. All six additional pixels matched exactly with the shelf lamp on and off. **252 of 259** affected pixels now have every contributing draw represented. The previous two wood sample failures remain, even though the resolved pixels pass. See the [tests](metrics.csv) and [source hashes](evidence.json).

The pinned capture used commit a4a671fa94c3fa66cd837c5402ec99c0aa300b45 and lighting signature 288aec2c7321d07c6c01005e96c780ce9310d28da2dda973068bfcd5dd571baf. The delivered geometry came from home-shell.glb mesh 2, draw 29, and detail-stair-hall.glb meshes 11 and 21, draws 27 and 81. The brass surface is six meters closer to the camera than the diffuser. Its transform, roughness 0.30, metalness 0.90, vertex inputs and lighting were read on the actual draw. The [ray check](brass-bounds.json) puts all 12 contacts outside the local probe regions. The shader uses fallback irradiance, the prefiltered environment, inverse-square lights and the widened soft shadow crop. No expected surface color enters the calculation.

The four 32-bit and four 16-bit dark sample buffers, five opaque controls, full image, projection and lighting probes are byte-identical to the [wood capture](../2026-12-30-shelf-ash/README.md). The other seven pixels need two bronze meshes and linen. This test is scoped to the strip, with the material assumptions for these contacts. It makes no frame-time claim.

## Reproduce

Run `python verify.py` on this archive. For a fresh capture, use the prior wood setup at the pinned scene revision. Set ASH and WOOD to the shelf-ash and shelf-wood archive directories. Keep the other environment variables and a fresh external WORK and OUT. Use this archive as code and run from the site root.

```powershell
$run=$env:WORK
$res=(New-Item -ItemType Directory -Path "$run/results").FullName
node "$env:PREVIOUS/calibrate.cjs" --boolean
node "$code/build.cjs"
node "$run/brass.cjs"
$p="$env:OUT/captures"
python "$env:STABLE/report.py" $p
node "$env:SURFACE/ids.cjs" $p
node "$env:PROBE/probe.mjs" $p "$run/probes.json"
python "$code/scope.py" $p $run "$env:WOOD"
node "$code/prepare.cjs"
node "$run/emit.cjs" $p
node "$run/base.cjs" $p "$run/line.cjs" "$run/probes.json" $res
node "$env:ASH/adapt.cjs" $p $res
node "$code/adapt.cjs" $p $res
node "$run/variants.cjs" $res
node "$res/independent.cjs" $p $res
node "$res/samples.cjs" $p $res
python "$code/score.py" $p $run --strict
```

The strict exit status preserves the two previous wood misses.
