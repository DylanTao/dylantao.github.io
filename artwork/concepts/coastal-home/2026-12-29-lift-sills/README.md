# Crossing the lift threshold, 29 December 2026

From the beach passage, looking down into the open car, a passenger could see a black strip between the stone and the walnut. A ray through the middle hit the bottom of the pit 191 mm below the floor. Near the stone edge some rays missed the pit as well. Upstairs, the same joint exposed the structure beneath the door.

| Stop      | Before                                                           | Copper sill                                                                      |
| --------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Beach     | ![Black opening across the lower landing](beachstep-before.webp) | ![Grooved copper meeting the walnut at the lower landing](beachstep-copper.webp) |
| Speakeasy | ![Supports visible in the gap upstairs](topdown-before.webp)     | ![A continuous tread across the upper landing](topdown-copper.webp)              |

The outer car posts pass 65 mm inside the upper opening and 68 mm inside the lower one. I let a fixed sill project 55 and 58 mm respectively. Each has a sloping lip, two grooves under the gates and two more across the tread. The top rises 4 mm above the stone. The first trial still looked black. The next carries the copper jamb’s vertex colours, with the grooves shaded down.

## What I checked

The [fit test](../../../../test/cliff-lift-sills.test.mjs) uses the delivered shell. It checks three points across the opening, 10 mm of running clearance at the posts, at least 15 mm beneath the sliding gates and the original walking field. The thresholds remain fixed as the car moves. The native walk test still boards at the upper stop and protects the well at both stops.

The ten Chromium views use the same shell, manifest, controller and listening room. The view from inside the descending car and the view out to sea matched pixel for pixel. Each 68-triangle sill shares the jamb material. Turning them off and back on in one tab cost six draw calls across the passes upstairs (1,548 to 1,554), one at the beach threshold (223 to 224) and none looking out to sea (211 both ways). The mid-ride frame counts varied too much for a cost comparison.

Full PNGs, the first dark trial, the two capture scripts and JSON measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-landing/` on the PC. The captures use the lab camera, a 970 × 620 viewport, standard quality and the RTX 3080 Ti. The camera tests cover the two approaches and the door positions. The side walls still show pale specks near the floor. I left the stone shader and the original model unchanged.
