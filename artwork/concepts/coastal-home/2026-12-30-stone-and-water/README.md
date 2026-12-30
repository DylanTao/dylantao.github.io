# Three more stone floors in the mirror

Keep the four existing floors in the public renderer. Adding the bar plinth, study loggia and cliff foundation to its occlusion test hid a further 83 draws from the outside camera. The improvement in draw count did not translate into a consistent timing win. Leave this version in the study.

- [Color and depth](pixels.csv) matched across nine views at 1920 × 1080 and 31 at 2560 × 1440, with the mirror half as wide and tall. The second set saved 1,010 draws in total. Each comparison rendered the native view, the three extra floors, a destructive control that hid visible geometry and a repeat. The control changed both RGB and depth every time. The probe compares half-float RGB numerically and depth by packed word.
- [Timing in milliseconds](time.csv) covers just the mirror on a Windows RTX 3080 Ti in Chromium with ANGLE D3D11. Each view drops 16 warm-up draws and keeps 32 blocks of four, alternating ABBA with BAAB. The second run visits the cameras in reverse. A block wins when the candidate mean is faster than the original within that block. Just 17–19 of 32 blocks won per view. Both runs improved the outside median, yet lagoon and shore each regressed once. Background load varied substantially. The logs also contain ANGLE X4000 warnings for shader functions and vector indexing.
- A useful next check would time the full moving view on a second graphics device. The best chance of a win is a camera looking under the house from far offshore.

## Replay

Use the a4a671fa94 scene at port 8080 and work from the repository root. The helper writes to a new scratch directory. Playwright serves the two changed modules to its own test page. No test flag reaches the visitor.

```powershell
$a="artwork/concepts/coastal-home/2026-12-30-stone-and-water"
$d=Join-Path $env:TEMP ("coast-" + [guid]::NewGuid().ToString())
python "$a/prepare.py" $d
$baseArgs=@("--base=http://127.0.0.1:8080","--dpr=1","--alt=$d","--minute=800","--settle=140")
$all=("outside,lagoon,shore,"+((0..27|ForEach-Object{"path$_"}) -join ","))
node "$a/compare.cjs" "$d/check" @baseArgs --w=1920 --h=1080 "--rooms=outside,lagoon,shore,path1,path6,path11,path17,path22,path26"
node "$a/compare.cjs" "$d/angles" @baseArgs --w=2560 --h=1440 "--rooms=$all"
node "$a/compare.cjs" "$d/cost1" @baseArgs --w=2560 --h=1440 --timing "--rooms=outside,lagoon,shore"
node "$a/compare.cjs" "$d/cost2" @baseArgs --w=2560 --h=1440 --timing "--rooms=shore,lagoon,outside"
python "$a/report.py" $d
```
