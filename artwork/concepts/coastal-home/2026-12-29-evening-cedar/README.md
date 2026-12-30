# What catches the last light?

At sunset I can pick out the two paper lamps from the water. A few minutes later it gets harder to see where the rooms end and the cliff begins. I tried lighting the underside of the proposed cedar roof.

![The current house at 2 pm, 4.43 pm, 4.52 pm and 9 pm in the same outside view.](current.webp)

December 7 in La Jolla, from the browser. All four views use the [outside camera](../2026-12-29-evening-front/outside.json) with the roof in place. The pictures below are design studies. They use the [proposed high roof](../../../../docs/house/sea-front-massing.md), a different camera and a clear view through the windows.

## From the pool

The original night drawing lit the glass itself. Here the light sits in a narrow bronze channel just above the sliding doors. It points up at the wood. The two door tracks come from the house on the site. Five upper panes follow the [view from the sofa](../2026-12-29-sofa/README.md#above-the-doors).

![Clockwise from top left, room lights alone, a strong continuous light, the dimmer continuous light and three short lengths.](pool.webp)

The bright strip drew my eye to the ceiling before the chairs. I turned it down to an eighth of the original power and compared one length against three. The three lights left dark spots between the windows. With one length the lamps stand out again.

The light also caught the point of the old arch in the upper left pane. In this drawing a short stone return covers that edge, above the track. The roof and the return are still proposals.

## From the water

![Crops from the sea camera. Upper row, room lights alone and strong strip. Lower row, three lengths and one continuous length at equal power.](sea.webp)

The edge is about eleven pixels deep in the 1280 × 720 view. I projected four rows of points onto the cedar. The [readings](levels.csv) are weighted RGB values in the rendered PNGs, on a scale of 0 to 255. The middle 80% shows how evenly the light reaches across the wood.

| Above the doors at 4.52 pm | Median |  Middle 80% |
| -------------------------- | -----: | ----------: |
| Room lights only           |   17.6 |   12.3–24.6 |
| Bright strip               |  172.3 | 157.3–179.0 |
| Three short lengths        |   64.1 |   43.6–83.6 |
| Dimmer strip               |   65.1 |   54.3–72.3 |

## From the sofa

![Looking west from the same seat at dusk and at night. Room lights alone on the left, dimmer strip on the right.](sofa.webp)

The sky patch stayed at 194.4 across all four dusk frames. After dark the ceiling above the glass reads more clearly with the dimmer strip. I would keep that option in the drawing. The dark water and the unlit wings in this study need their own check before judging the whole house at night.

## Where the roof steps

I laid the [three small frames](../2026-12-29-high-light/README.md) on the new roof. Each is 80 by 120 cm. The bedroom frame ran straight into a 1.2 m step. On the left the stone covers part of the glass. On the right the whole frame fits on the lower ledge.

![Same view from above with a flat gauge in place of the bedroom window. The step covers one side on the left. The frame stands clear of the step on the right.](fit.webp)

Of the [117 points](fit.csv) under that frame, 39 hit the upper bed. Moving the edge of the stone back 55 cm leaves 25 cm on the side facing the step and 30 cm on the other. All three frames now sit on level stone in the [high roof drawing](../../../../bin/render_sea_front_massings.py). The other two drawings retain their original profiles. The plants still follow the old slope. Some of them appear through the new stone.

## At the reading chair

From the centre of the ledge on the chair, the far corner of the opening sits 55.73° above the horizon. Even in June the sun is only 38.97° high at 9 am. A mirror on a vertical wall can turn the light to one side. It keeps the angle above the horizon.

I followed [the sun](beam.csv) every minute from 5 am to 8.29 pm on March 20, June 21, September 22 and December 21. No direct beam reached the reader's eye or the five spots on the ledge through this well on those dates. The sun in this test is a point.

There is still light from the sky. I compared [five places to put a book](reading.csv) with the same horizontal surface in the open under a uniform sky. With dark walls, none of the sampled rays made it through. With a lining that reflects 90% at each bounce, the ledge got between 0.74% and 0.92% of that outdoor light. At the centre I measured 0.83%. Taking away everything above the glass raised it to 1.04%. I would keep the reading lamp.

The [calculation](ledge.py) follows rays through a hypothetical opening from 5.00 to 9.66 m above the house datum. It borrows the [pitched panes and bronze bars](../2026-12-29-study-well/README.md), allows 80% through the glass and checks the actual meshes below and above the opening. It treats exterior obstacles, including the existing planting, as opaque. This estimates only the contribution of the well. It leaves out the windows, weather, scattering and light reflected inside the room.

A regular grid kept sampling the same edges. Two Fibonacci lattices of 75,025 and 196,418 points brought all the estimates within 0.00011 percentage points of each other.

## Repeat the study

December 29, PC. The study uses the current Blender file, the lower door tracks and the interior lighting positions in the site manifest. It treats glass as clear, keeps the room lights fixed and omits the browser's other lighting effects. The lamp powers are study settings. They do not specify a fixture for a building. The two low options each use 10 units in Cycles, the bright one 80. Each hour uses one exposure for all options.

[The fit check](fit.py) sets the old and revised roof edges in turn. It uses a flat gauge, leaving the opening uncut. [The sun directions](sun.mjs) use the site clock.

[The renderer](roof.py) checks three rays from each low-power section against the actual cedar underside. It writes 21 PNGs and a list of sample coordinates without saving the model. [The measurements](levels.py) use the full frames. The contact sheets are reduced for reading.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-evening-cedar"
$out = ".jekyll-cache/visual-qa/cedar"
New-Item -ItemType Directory -Force -Path $out
node bin/lab_scene.cjs "$out/current" --base=http://127.0.0.1:8080/ --clock=2026-12-07T14:00:00-08:00 --look=realistic --w=1440 --h=900 --dpr=1 --actions=@artwork/concepts/coastal-home/2026-12-29-evening-front/outside.json
node "$study/../2026-12-29-sofa/tracks.mjs" $out
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/roof.py" -- "$out/final"
python "$study/levels.py" "$out/final"
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/fit.py" -- "$out/fit"
New-Item -ItemType Directory -Force -Path "$out/reading"
node "$study/sun.mjs" "$out/reading"
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/ledge.py" -- "$out/reading"
```

The PC keeps all the original renders, the first lighting trials and the ray checks at `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-evening-cedar/`.
