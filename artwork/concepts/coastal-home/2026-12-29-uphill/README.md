# Looking back from the stair

On the way up to the gate, turn around and look back at the three skylights. The wall hides the planting for a little longer than I expected. I would swap the grass for its lighter drawing behind that wall, about 23 cm before the last hidden view on this walk. Waiting another half step leaves a visible jump.

The [descent](../2026-12-29-sightlines/README.md) numbers positions along the stair from the gate. On the way down I would switch to full leaves at 17. Coming back I would use 16½. Those distinct thresholds leave room to turn around without switching on every step. Crossing the thresholds only makes sense on this passage, with the wall still in place. From above the glass the full leaves matter.

| On the way up | Changed pixels across 15 views |
| ------------- | -----------------------------: |
| 17            |                              0 |
| 16½           |                              0 |
| 16            |                              0 |
| 15¾           |                       16 to 60 |
| 15½           |                      77 to 105 |
| 15¼           |                     114 to 142 |
| 15            |                     136 to 166 |
| 14½           |                     204 to 255 |

The [120 views](return.csv) compare the full drawing with one triangle per leaf. I sampled the middle of the stair and 40 cm either side, with the eye raised 20 cm in all three positions. Each pass covers about a metre per second. The quarter step from 16 to 15¾ moves the eye 11.5 cm inland along the stair plan and 6.45 cm higher. The camera looks directly at the beds even while walking away.

For each track I tried still air, a six o'clock morning breeze and three starts in the afternoon breeze. [The bend](lean.mjs) comes from the site's wind at each vertex, with the original weights. I chose the sage profile for the shrubs and their flowers, grass for the other soft planting and fixed woody stems. The largest displacement was 112.6 mm. None of the face boxes in either new drawing entered the 10 cm margin around the lights.

At 16 the full planting would cover at least 5,723 pixels without the walls. Neither drawing reaches a single pixel there, even leaving glass, railings and screens out of the blockers. The [check](check.py) also matches six outward views in still air. This measures leaf silhouettes at 1440 × 1000. A moving shadow or a reflection might still reveal a change. This is a study of the proposed roof. The live garden stays as it was.

## Repeat from the repository root

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-uphill"
$out = Join-Path $env:TEMP "garden-return"
New-Item -ItemType Directory -Force -Path $out | Out-Null
node "$study/../2026-12-29-evening-cedar/sun.mjs" "$out"
blender -b --factory-startup --disable-autoexec -t 4 artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/return.py" -- "$out"
python "$study/check.py" "$out/return.csv"
```
