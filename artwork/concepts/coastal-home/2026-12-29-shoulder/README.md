# Where the shirt catches

The inside of the elbow shows a tiny sawtooth edge at the top of a pull-up. It fades as the arm straightens. I would try changing the weights around the inside of the cuff before adding cloth to the download. Keep the hand on the bar, then check the sleeve in a hang, at the keyboard and through a meal.

![The view from the gym tripod cropped without magnification. Red on the right marks visible crossings where the orange arm meets the navy sleeve.](lizard-tripod-0.5.png)

## What reaches the camera

On the lizard at the top, 197 points where the sleeve meets the skin have a clear line of sight to the tripod. Just 49 pixels contain one of these points and show both materials in the surrounding three-by-three square. An edge pixel is not a hole. From the tripod the largest patch of exposed arm completely surrounded by shirt in eleven poses was three pixels. Looking up at the elbow with a separate inspection camera, a [16-pixel patch](lizard-inspection-0.625.png) separates from the forearm on the way down.

![The inspection camera at the top shows the edge on the inside of the cuff. The right half marks visible intersections.](lizard-inspection-0.5.png)

The [CPU view test](inside.mjs) uses the authored 52-degree tripod at 1440 by 1000, looking at the centre of the box around head, hands and feet. The 540 by 420 inspection view aims at the right forearm bone with a 27-degree field of view. Both include opaque triangles from the gym and the figure. These are flat geometry diagrams without browser camera smoothing, spring arm, animated props, materials or antialiasing.

The [results](views.csv) count distinct intersections of shirt edges with arm triangles in the frame. One edge can cross the skin more than once. A point counts as visible if a ray from the camera meets no triangle more than 0.01 mm in front of it. I count an enclosed patch only if every neighbour at its boundary shows shirt, even diagonally, and a crossing is nearby.

## Why test a pull-up?

The gym uses the [lift rig](../../../../assets/js/home-scene/lift-rig.mjs) to put each figure at the bar. The animation stored in the GLB moves differently. I checked nine poses in each of 14 stored clips and six lifts across five figures. The [900 samples](actions.csv) count each intersecting edge once, including the cloth inside the sleeve. The table gives the average range across the five figures, taking each figure's highest count minus its lowest first.

| Movement                        | Change in edges crossing the arm |
| ------------------------------- | -------------------------------: |
| Overhead press                  |                              356 |
| Pull-up                         |                            345.2 |
| Dip                             |                            323.8 |
| Curl                            |                            248.8 |
| Back squat                      |                               39 |
| Front squat                     |                             19.4 |
| Typing, from the animation clip |                                0 |

The front squat reached 802 crossings but most persisted throughout the lift. On the lizard I counted 12 edges in the hang, 466 with the chin up and 12 back in the hang. Three checks make the pull-up worth trying.

- Across the five figures, 1,603 of 1,731 crossing edges at the top started within 12 cm of an elbow in the rest pose.
- Shortening each edge by half a millimetre at each end still left 1,539 crossings.
- The bounding box search matched an exhaustive triangle check for all 20,792 sleeve edges on the lizard in the hang and the hold.

My first pass kept the previous arm twist between poses, making a larger patch at a quarter of the lift. Releasing the rig before each mixer step as the controller does took that patch away. Both studies here use the corrected order.

## Repeat

From the site root, run the [CPU probe](shoulder.mjs) and the view test in PowerShell.

```powershell
$dir = "artwork/concepts/coastal-home/2026-12-29-shoulder"
$env:OUT = Join-Path $env:TEMP ("pullup-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:OUT
node "$dir/shoulder.mjs" 8 | Set-Content -Encoding ascii "$env:OUT/actions.csv"
node "$dir/inside.mjs" | Set-Content -Encoding ascii "$env:OUT/views.csv"
```

The clip samples run from frame 0 through 96 at 24 fps. The rig samples use eight equal intervals of a repetition, with phase 1 wrapping to the start. They use the gym station, the idle clip over one repetition and full lift weight. This leaves out transitions and secondary movements.

For the shirt and the largest skin mesh, each tested triangle has an arm or forearm as the strongest bone at all three corners. Stretch and compression count edges longer than 3 mm at rest whose length changes by more than half. Maximum gain measures the largest increase in that set in millimetres. Counts depend on mesh density and miss contacts wholly inside a triangle or between samples. No garment, animation or site code changed in this test.
