# Six drawings under a brass light

December 27, 2026 · W6 · Study and library

![From the hearth, before and after mounting the pinboard](hearth.webp)

From the fire there was a short brass line hanging between the lamp and the wall. A turn toward the desk showed the other half of the problem. The pinboard still hung where an old divider used to stand.

Both oak rails now touch the limestone. The brass shade rests on two feet on the upper rail. Six sheets that used to catch a blank gradient carry drawings of the house, a winding stair, the low chair, the headland, a maple and a lantern. Each has a pin at the top. The [drawings](studies.svg) share one 384 × 256 four-bit image, 5,809 bytes. The light on the brass comes from the room.

![The six sketches from the study](fixture.webp)

![A view from behind the monitor at nine in the evening](bench.webp)

## How much reflected sunlight reaches the paper?

![The study at 2:15 in the afternoon in December and June](sun.webp)

A bright window can light a room even when very little sunlight bounces straight from a sunlit patch onto the desk. The [earlier walk](../2026-12-26-winter-sun/README.md) showed the broad fill. Here the question was whether to extend the lounge's first reflection of sunlight to the study.

The desk sits where two sets of lighting samples overlap. The study supplies 30% and 26% of the interpolation weight over the two pieces of paper and 13% at the turntable. The library supplies the rest. I tested the extra light in both sets together. I also traced from those three points and four upright record sleeves, independently of the interpolation.

For each point I measured 16,384 cosine-weighted directions at two rotations and checked with 65,536 directions. A ray left the surface 35 mm above it, travelled up to 16 m to a diffuse surface and tested another 64 m toward the sun. The table counts directions with a sunlit first hit in the larger run. Each desk column pools three points, each record column four.

| Local time | Dec 10 desk | Dec 10 records | Jun 21 desk | Jun 21 records |
| ---------- | ----------: | -------------: | ----------: | -------------: |
| 09:00      |           0 |              0 |           6 |             16 |
| 12:00      |           0 |              0 |           0 |            972 |
| 14:15      |           0 |              0 |           0 |            488 |
| 16:15      |           5 |            190 |           7 |           1240 |
| 21:00      |           0 |              0 |           0 |              0 |

The counts show where the paths reach. For scale, the Chromium trial toggled the extra light in the same camera between a control, the normal probe directions, a seven-degree rotation, and the control again. These are changes in mean linear luminance in two fixed crops of the 1440 × 1000 frame. Each pair gives the normal and rotated result.

| Afternoon     |       Desk paper |          Shelves |
| ------------- | ---------------: | ---------------: |
| Dec 10, 14:15 | +0.058%, +0.093% |      +0.035%, 0% |
| Dec 10, 16:15 | +0.028%, +0.035% |      +0.035%, 0% |
| Jun 21, 14:15 | +0.178%, +0.216% |      0%, +1.142% |
| Jun 21, 16:15 | +0.540%, +0.479% | +1.068%, +0.222% |

The winter desk shifted by at most one eight-bit channel step. The summer shelves do receive reflected sunlight, but the apparent strength changed considerably with the sampling angle. Both crops held at night and on repeating the control. Keep the existing sky, local lights and lounge sunlight. Revisit if the openings change or a more stable estimate can resolve the summer shelves. These measurements cover one diffuse bounce on the opaque geometry at the sampled dates and times.

## Repeating the work

The geometry starts at `3f1fbf4e7`. From the repository root in a separate checkout, set `$j` to this journal directory and `$d` to a fresh scratch directory. Run `python "$j/raster.py" "$d/studies.png"` with PyMuPDF, then open the baseline house with Blender 4.5.9 in background mode and pass `--python-exit-code 1 --python "$j/fit.py" -- "$d/fit"`. Copy the resulting `fit.blend` to `baked.blend` beside it and copy the baseline baked-light report there. Run `bin/bake_coastal_light.py` on that copy with `--prefixes=library_refined_hearth__brushed,study__pale oak,study__cork board,study__sketch paper` as one argument. Export to `$d/fit/raw` with `bin/optimize_coastal_exports.py --only=room-library,room-study --active-geology-ao`. Use scratch report and custody paths. Run `python "$j/deliver.py" "$d/fit"` to carry just the four primitives into the original streamed models.

The close camera looks at `[-12.48, 1.89, 4.44]` with yaw 1.8, pitch 0.07, radius 1.43 and a 45° lens. The hearth uses `[-12, 1.19, 3.37]`, 2.17, 0.04, 2.21 and 63°. Both native and delivered overlap audits found zero unapproved penetrations or visible coplanar conflicts on the four parts. The whole-house visible overlap totals stayed at 0.8556 and 1.406 square metres respectively. The initial compressed transfer estimate is 4,188,125 bytes against the 4 MiB limit.

Moving the board changed the study bounds. Running `node bin/build_home_map.mjs` put the library before the study in the north-to-south order. Checked pointer access to every destination on desktop and phone layouts, then followed the two columns by keyboard. From the study, Up reaches the tea garden. Left, Down and Right go through the guest bathroom and library and return to the study.

For the light comparison use the delivered house from this revision and the matching site on port 8080. The generated harness lives three levels below the root. It checks the geometry fingerprint, the light signature and the browser's sun direction and intensity. Lab switches stay in scratch files.

```powershell
$j = "artwork/concepts/coastal-home/2026-12-27-study-reflection"
$d = $env:OUT = ".jekyll-cache/visual-qa/desk-replay"
$env:SITE_ROOT = (Get-Location).Path
New-Item -ItemType Directory -Force $d | Out-Null
node "$j/prepare.cjs"
node "$d/collect.cjs" --refresh-lounge-solar
node "$j/winter.mjs" $d "$d/winter.json"
node "$j/control.cjs"
foreach ($entry in @("win=2026-12-10T14:15:00-08:00", "summer=2026-06-21T14:15:00-07:00")) {
  $key, $date = $entry.Split("=")
  node "$d/compare.cjs" "$d/$key" "--clock=$date" --w=1440 --h=1000 --live --live-paths=assets/js/home-scene --reduced --base=http://127.0.0.1:8080/ "--actions=@$d/inspection.json" "--patch=$d/changes.json" *> "$d/$key.log"
  if ($LASTEXITCODE) { throw $key }
}
python "$j/delta.py" $d
```

The trial brackets, blank version, shadow traces, audits and all 24 comparison frames are kept in the Windows archive under `tools/out/2026-12-27-study-reflection/`.
