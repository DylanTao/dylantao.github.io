# How far does a sky ray need to look?

A view back towards the bluff needs the land at the horizon. Higher in the sky the same search continued long after the ray had cleared every hill. The new stopping point changes neither the terrain samples nor the step size near the horizon.

At distance `t`, the ray's height relative to the curved surface is `eye.y + t * (d.y - drop * t)`. Up to the original search distance `D`, this is at least `eye.y + t * (d.y - drop * D)`. When that slope is positive we can stop at 405 m. The local capture looks down from 400 m. The highest regional sample was 292.32 m rounded up, plus at most 12 m of canopy. Linear interpolation and the fade between the two maps stay within the bound. We leave five metres for half-float rounding and filtering. A nonpositive slope keeps the original limit.

## Measured on the desktop

The [two runs](runs.csv) reverse the same ten camera positions on an RTX 3080 Ti through Chromium, ANGLE and D3D11. Each draws only the dome at 1920 × 1080 into RGBA16F, using the live scene's maps and camera. One run took 0.875 → 0.596 ms, the other 0.831 → 0.570 ms, averaging the ten per-camera middle values. Nine views improved both times. Facing out to sea cost another 0.004 to 0.005 ms. The shorter march won 403 of 480 timing blocks. Geometry, other passes and presentation are outside this measurement.

All four half-float channels matched exactly for 41,472,000 pixels. Repeating the original draw also matched. Removing all distant land changed over a million channels in each view. A further three-camera run against the integrated shader at 1280 × 720 also matched. The driver still reports two dynamic indexing warnings elsewhere in the renderer.

## Recheck

Start the local site. From the repository root use separate empty output directories outside the checkout. The script takes the original from the running shader by removing only the bound. It alternates ABBA and BAAB GPU timer queries, dropping three warm-up blocks, averaging the two draws of each kind per block and recording the upper middle value. A disjoint timer, missing map or failed pixel control stops the run.

```powershell
$script = "artwork/concepts/coastal-home/2026-12-30-sky-limit/compare.cjs"
node $script "$env:TEMP/sky-forward" --dpr=1 --minute=800 --settle=130 --w=1920 --h=1080 --blocks=24
node $script "$env:TEMP/sky-back" --dpr=1 --minute=800 --settle=130 --w=1920 --h=1080 --blocks=24 --rooms=path23,path20,path16,path11,path9,path6,path1,lagoon,shore,outside
node --test test/far-field.test.mjs
```
