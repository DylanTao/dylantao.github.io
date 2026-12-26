# Three crossings on one stair

Walk down from the main entrance at one in the afternoon. The eye stays in the stairwell. Halfway down, the house reports that the visitor entered the upper library. It reports a bathroom lower down, then the lounge.

Each row shows the frame before a room change, the first frame in the new room and the following frame. The recorder saves the lightness of each pixel at 192 × 108.

![First walk. The ceiling brightens in the first row, the landing fills most of the second row and the doorway darkens in the third.](first.png)

![Second walk. The upper landing again brightens as the house switches from outdoors to the library.](second.png)

| Room change               | Mean brightness change, first walk | Second walk | Shadow rebuilds, first and second |
| ------------------------- | ---------------------------------: | ----------: | --------------------------------- |
| Outside to upper library  |                             +22.07 |      +18.72 | 1 and 1                           |
| Upper library to bathroom |                              −9.52 |      −27.61 | 0 and 0                           |
| Bathroom to lounge        |                             −10.98 |      −10.79 | 0 and 1                           |

The scale runs from 0 to 255. In both walks, the first change coincided with a shadow rebuild and no horizontal turn. The middle row warrants a different check. A surface takes up most of the view. The first walk turned 17.2 degrees at that instant and the second kept its heading. Neither rebuilt the shadow. These frames show where to look. They cannot isolate the cause while the eye is moving.

## Why the first recordings missed it

The [recorder](../../../../bin/record_coastal_flashes.cjs) used to ask the browser where it was between keyboard commands. Sometimes the visitor had already walked past a tread. The camera swung back to find it. Two runs reached 31 and 49 of the 61 waypoints. Aiming farther down the stair alone still missed steps.

The recorder now checks the walker after each drawn frame. It sends keyboard events to the canvas, keeping the original 40 cm waypoint tolerance and the scene’s own collision checks. It never sets the eye or the walker’s position. Both repeats reached all 61 waypoints. The first captured 102 frames in 13.9 seconds and the second 110 in 14.7 seconds. The recorder reads back the canvas, so these are diagnostic runs. The separate Playwright keyboard test still exercises a round trip with browser input.

## Repeat the visit

With the local site on port 8080, run these from the repository root. Use another name for the repeat. The [sheet script](crossings.cjs) checks the complete journey and any browser errors before assembling the rows.

```powershell
$out = ".jekyll-cache/visual-qa/cel-timing"
New-Item -ItemType Directory -Path $out -Force | Out-Null
node bin/record_coastal_flashes.cjs "$out/stair-key1" --base=http://127.0.0.1:8080 --w=1440 --h=900 --time=2026-10-23T13:00:00-07:00 --scenario=walkEntrance --seconds=42 --live
node artwork/concepts/coastal-home/2026-12-25-stair-flash/crossings.cjs stair-key1
```

Keep A2 open. Compare the same eye on either side of the first room change. Check the stair volume in the manifest against [roomAt](../../../../assets/js/home-scene/walk-controls.mjs) and test the side door, the lower landing and the climb back out. The curtain at the glass front and the thin post in the study need separate visits. Raw frames and logs stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-cel-timing/`.
