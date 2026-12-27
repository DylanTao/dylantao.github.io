# Around the end of the desk

December 27, 2026 · 3D-A

![Two walks around the end of the desk. Above, the feet stay close together while the body pivots. Below, the body turns as the forward foot lands.](turn.webp)

Watch the closer shoe as Sirui walks past the desk. It should stay over the same floorboard until his weight reaches the other foot.

![Four moments in a single step, with the old walk above. In the lower row the nearer shoe holds its place while the far leg swings past.](sole.webp)

I tried the walk on all five figures. In the first version the mixer swung the legs as the whole figure travelled. The foot correction could raise an ankle, but the route still carried both shoes forward together.

The [new walk](../../../../assets/js/home-scene/planted-feet.mjs) marks out each step along a level stretch of the route. Each shoe takes a bearing from the path where it lands. The body starts to turn before reaching the corner. The knee bends and the hips come down a little so the outside leg can reach. The shirt, arms and hands keep their animation.

| Along the first two turns                                                 |  Earlier | With the new walk |
| ------------------------------------------------------------------------- | -------: | ----------------: |
| Furthest the supporting ankle moved from its first position in one stance |   274 mm |     Under 0.01 mm |
| Lowest sole relative to the floor, four figures                           |   −13 mm |           +0.5 mm |
| Lowest sole on the long foot                                              |   −16 mm |           +0.5 mm |
| Highest point reached by the bottom of a swinging shoe                    | 11–13 mm |           55.5 mm |

The [regression](../../../../test/coastal-room-stride.test.mjs) samples the walk out of the study at 60 Hz, starting 0.41 seconds into the walking section. At each of 220 samples per figure I measured the lowest vertex carried by each foot. I used the same support intervals on both walks. The new walk keeps the ankle and shoe orientation steady through each of those intervals. Neither leg exceeded its reach. The pictures use a fixed camera near the desk and the same moments in both walks.

## The inside of a bend

A straight line between two footprints cut the corner. At one bend the ankles passed just 55 mm apart. I brought the swinging foot alongside the other one halfway through its arc and let the old pivot handle short switchbacks.

In a separate check I sampled the routes between all ten rooms in both directions, 30 times per second. This checked the leg solver on one figure. Of 107,782 positions, 79,591 used the new walk. At 99% or more of the correction the smallest ankle spacing was 190 mm. During the handover to the original motion the solver trimmed less than a tenth of a millimetre from the longest reach. Stair treads, seated transfers, the coffee walk and the visitor’s first-person controls keep their own motion.

I also timed the leg calculation in Node on the PC. The median over 5,280 samples per version rose from 0.049 to 0.069 ms per pose. The 95th percentile went from 0.077 to 0.116 ms. Planning the footprints once at the start of this walk took a median of 0.109 ms. Those figures cover the leg calculation alone. The renderer and mixer sit outside the timer.

## By the fire

![Across each row, the original shirt, two softer room light trials and the strongest sheen. The sleeve remains hard to see beside the fire. At the desk a bright line develops on the shoulder.](sleeve.webp)

I softened the direction of the bounced light on the shirt by a fifth and then took it out entirely, keeping the average light. By the fire even the second change moved the picture by at most four colour levels out of 255. I tried the cloth sheen from the furniture next. At the desk the top of the shoulder caught the light. By the fire I still lost the outline of the upper arm. I kept the original finish.

## The cut to lunch

![The public visit at reading time, the table waiting for lunch and Sirui at the table.](lunch.webp)

In a separate Chromium visit I advanced the clock from 1:59:55 to 2:00:04 pm. The regular clock check started the walk. It reached lunch and the seated eating motion without a console error. The camera went straight to the table. The empty seat in the middle picture is what the visitor sees while the walk is still in progress. The timing of that cut remains with 3D-F.

## Behind the bedroom wall

![First the old wall view, then the same completed arrival through the public bedroom view, on desktop and a narrow viewport.](bed.webp)

One of the [bedroom checks](../../../../test/visual/room-journeys.spec.js) counted colours through a camera set 4.6 m from the bed. The wall filled the frame and had enough colours to pass. The check now stays in the selected room view and verifies its distance as well as the image and the measured leg contacts. At 390 pixels the right edge still cuts into the sleeper’s hair. Check the framing with 3D-F.

The captures, trial code, measurements and logs stay on the PC under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-footfall/`.
