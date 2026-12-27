# Below the paper shade

December 27, 2026 · 3D-A and 3D-F

![Lunch at 1440 pixels, before above and after below. Dinner at 390 pixels, before on the left and after on the right. The lower view opens up the space between the face, fork and plate.](bite.webp)

My eye went to the white paper over the table. When I watched a whole bite, I sometimes missed which hand brought the food up. Lowering the eye let me keep the light on the table. A narrow strip of the shade remains in the upper corner of the phone view. The wide view looks past the window post.

I tried looking across the bench, straight down the table and along the kitchen. From the side I could see the wall print but lost the nearer hand behind the wood. From the front the glass came up over the face. The [two views I kept](../../../../assets/js/home-scene/hour-shots.mjs) are close to seated eye height and a little to one side. Lunch and dinner share them. The light distribution, room geometry and view of the empty kitchen stay as they were.

## The end of the bench

![The same dinner pose before and after, from the same angle. A dark crescent of sleeve comes through the oak on the left. The elbow clears the panel on the right.](bench.webp)

The bench ends 35 cm from the centre of the seat. The left elbow sometimes went right through it. Moving every elbow inward also brought the arm too close to the body during a sip.

For a given shoulder, wrist and pair of bone lengths, the elbow can move around a circle. When the ordinary bend would put it against the oak, the [arm solver](../../../../assets/js/home-scene/dining.mjs) takes the lower intersection of that circle with a plane 10 cm inside the panel. The sleeve needs most of that gap. A run with the original wrist targets let me check that tucking the elbow alone kept the wrist in place.

## When the rim leaves the lips

![Two trials at 38.07 seconds into lunch. The earlier forearm disappears into the black shirt. The second stays in front of the body as the glass comes down.](shirt.webp)

At the top of one sip a wrist lined up almost exactly opposite the direction that guides the elbow. In the original run one figure’s elbow travelled 294 mm between samples 50 ms apart. The hand now turns around the side of the glass as it rises. The elbow aims slightly forward and down. [The lift and return](../../../../assets/js/home-scene/dining-motion.mjs) meet the drinking pose at the same glass tilt and head angle.

The largest step I measured on that figure in the revised lunch and dinner samples was 99 mm. The [regression](../../../../test/dining.test.mjs) follows both meals for 42.5 seconds on each of the five rigs. It checks elbow motion, the space beside the wood and the distance from the middle of the forearm to the torso axis. Those distances are proxies. The close-ups matter too.

## What the view costs

I held the pose at two seconds and switched cameras in both orders. Each sample covers 2.2 seconds of warm frames at Standard quality on the PC. The [measurements](frames.json) use October 23 at 2:15 pm and 8:55 pm in La Jolla.

| View             | Draw calls | Median interval | 95th percentile |
| ---------------- | ---------: | --------------: | --------------: |
| Lunch, original  |      1,128 |        26–32 ms |        36–40 ms |
| Lunch, lower     |    948–950 |        26–29 ms |        35–38 ms |
| Dinner, original |        645 |        17–18 ms |        31–33 ms |
| Dinner, lower    |    596–599 |           16 ms |           27 ms |

Both cameras submitted fewer draws. Desktop timings overlap at lunch. These measurements leave actual phone performance open. The viewpoints, rejected poses and the scripts for the comparison are under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-meal/` on the PC.
