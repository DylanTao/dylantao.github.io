# Light through three folds of linen

**The lounge curtain passes on all 128 glass addresses it affects.** At draw 5, 376 fragments cover those addresses in mesh order. The maximum linear RGBA error there is 0.00005071 in both lamp states. The limit is 1/1024. The same test passes using the predicted glass from glass-final and when using the captured destination just before the curtain. Over all 1,718 addresses the maximum is 0.0007595 lit and 0.0006762 dark. The maximum error in the lamp change is 0.0001089. See [scores and controls](result.json).

The [CPU material](weave.py) clips to the sampled glass addresses, checks depth against the glass and computes perspective-correct position, normals, tangents and UVs for every crossing. It shades the two-sided weave with the provided camera, sun and shadow atlas, point lights, probes in regions 6 and 7, prefiltered sky, forward scattering and sheen. The fine yarn modulation vanishes at this footprint. The hem, heading, doorway fade and fog are outside these samples. The code checks these conditions. Each face covers a fraction of the pixel and the original blend state preserves destination alpha. No reference color enters the material.

## A device-dependent detail

NumPy's float32 sine in the linen hash fails 6 pixels per light state at 0.0010701. Even a tiny difference in the sine matters after multiplication by 43758.5453 and taking the fractional part. [An isolated GL test](grid.cjs) evaluates the authored hash on a 32 by 32 integer grid in a separate full-screen shader. This computation has no camera or scene inputs. The [4 KiB scalar lattice](hash.json) supplies coarse fabric data for the CPU replay. Its extent covers this camera only. It is specific to the tested NVIDIA ANGLE backend. A second shader measures coverage and the coarse value on actual triangles for validation. None of those fragment readbacks feed prediction.

Removing coarse modulation still narrowly passes the RGB threshold at 0.0007583, about 15 times the peak error with it. Blocking diffuse and forward transmission from behind fails all 128. Omitting the curtain also fails all 128. This test covers one pose and this single transparent draw. It does not certify later window reflections, hardware speed or an end-to-end WebGPU frame.

## Compose and verify

Use the saved glass-final/live2 capture, shelf-front fields and glass-final/predicted arrays. ROOT is the external run root. ARCHIVE is the directory holding glass-rear. CODE points here. To compose in Python, put this folder on the module path and pass either RGB or RGBA arrays in mainAddresses order.

```python
import weave
layers = weave.build(root, archive)
after = weave.compose(before, layers)
```

The following checks need Python and NumPy. Run in a fresh external folder.

```powershell
$pred="$ROOT/2026-12-30-glass-final/predicted"
python -B "$CODE/check.py" $ROOT $ARCHIVE $pred --check
```

The optional second check reproduces the material texture and derivative measurements using Node with Playwright Chromium and the same ANGLE backend. All browser requests are fulfilled locally. The raw diagnostic readbacks are kept outside the archive.

```powershell
python -B "$CODE/check.py" $ROOT $ARCHIVE $pred --hits hits.json
node "$CODE/grid.cjs" "$ROOT/2026-12-30-glass-final/live2/captures" hits.json gpu
python -B "$CODE/lattice.py" gpu
python -B "$CODE/check.py" $ROOT $ARCHIVE $pred --probe gpu --check
```

Only use --record on a copy when saving an independent benchmark. The archived scores retain the initial CPU failures.
