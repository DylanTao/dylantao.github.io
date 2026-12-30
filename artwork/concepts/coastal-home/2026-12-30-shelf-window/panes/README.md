# The six glazing draws

All six successive draws stay within 1/1024 linear RGBA in both shelf-lamp states at all 1,718 glass addresses. Starting with the **measured destination after draw 14**, maximum error after draw 20 is 0.000008032 lit and 0.000008029 dark. The test covers one frozen 640 by 360 view before postprocessing.

| Draws     | Object        | Samples per face | Worst cumulative error through the pair |
| --------- | ------------- | ---------------: | --------------------------------------: |
| 15 and 16 | Facade        |            1,718 |                              0.00000321 |
| 17 and 18 | Lounge door   |            1,296 |                              0.00000621 |
| 19 and 20 | Terrace guard |            1,656 |                              0.00000804 |

[The CPU model](panes.py) projects the recorded indexed meshes, interpolates position and smooth normals and estimates roughness over each pixel quad. It evaluates direct specular light with filtered sun shadows, environment reflection from the original PMREM and multiscattering from the recorded probe field. The black dielectric contributes no diffuse light. Each hit adds reflected RGB to the attenuated destination and preserves alpha. The two settings reuse a single set of calculated pane contributions.

[The first attempt](score.json) got coverage right yet failed on all 1,296 door samples. Its mirrored transform reverses triangle winding even when the selected shader already flips the normals. Correcting the culling choice separately fixes the reflection. Skipping that step again reproduces the failure. Omitting either the environment reflection or all reflected light fails all 1,718 samples in each state.

[The comparison](score.py) verifies both material programs, depth ordering, the address list, all seven repeat controls and each changed-pixel mask. Cumulative comparisons carry the prediction forward from draw 14. The isolated diagnostic also scores each draw against its own measured input. No measured colors determine the coverage, shading or blend factors. This experiment alone leaves the input behind the six layers, other cameras, the final display transform and hardware timing untested.

## Replay

Use Python and NumPy with the saved clean capture from the [foreground study](../../2026-12-30-glass-final/) and the previous front-surface geometry. ROOT holds the external study directories. CODE is this folder.

```powershell
$cap = "$ROOT/2026-12-30-glass-final/live2/captures"
$fields = "$ROOT/2026-12-30-shelf-front/fields.bin"
python -B "$CODE/score.py" $cap $fields --check
```

Add `--require-first` to make the original door failure fatal. Use `--record` only in a fresh external folder. To start from an independent prediction, pass `panes.compose(panes.prepare(cap), before14)[20]` a 1,718 by 3 or 4 linear array in mainAddresses order. It returns an array with the same shape and leaves its input intact.
