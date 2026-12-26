# Which light moves with the car?

Sirui asked on November 20 about the distance between the drawings and the built house. In the [first view from the beach](../beach.webp) the brightest spot stayed upstairs while the cab sank into shadow.

## Follow the ceiling strip

![Views from one spot on the sand with the light fixed above, then travelling below, through four lift poses](beach.webp)

The warm patch is visible halfway down and just under the arch at the beach. Across these four frames the brightest pixel in the shaft moved through rows 270, 421, 616 and 270. Before the change it stayed within one pixel of row 270. I would keep the moving light. From farther along the beach the rock still obscures the threshold.

The [ceiling generator](../../../../../bin/refine_coastal_cliff_passage.py) builds the strip on the door side at x −12.8355 m, z −9.333 m in browser coordinates. It assigns the strip to the cab. The light called `cliff-door-lantern` sits 13 cm below it. The light and the area it can reach stayed at the upper stop while the strip and ceiling moved away.

The [lift](../../../../../assets/js/home-scene/cliff-lift.mjs) now sends the same change in height to the [lighting code](../../../../../assets/js/home-scene/light-installations.mjs) as it sends to the car. The shaft, landing and passage lights keep their positions. The geometry, travel, colours and power stay the same.

## What I checked

The [same probe](../probe.cjs) places the cab at the top, middle, beach and top again. For the lower row, a test tab loaded the two local modules and passed the offset callback in the controller. Both rows use the Docker site on localhost, standard Photoreal, reduced motion and December 25 at 4:52 pm in La Jolla.

Each panel shows the same 360 × 508 crop at native resolution. The [comparison script](compare.cjs) records the [brightest pixel](comparison.json) by the sum of its three colour channels in a fixed window around the shaft, columns 706–836 and rows 224–659. The upper stop and return PNGs match byte for byte in each run. Both versions show the same pixels at the top. These are film poses. A separate test follows the lamp through the actual ride and release from a film pose.

Branch `work/drawings-1225`. The original captures and test-tab overrides are in the PC archive at `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-drawings/`, in `drawings-2/` and `drawings-follow-up/`.
