# The gym from both ends

December 29, 2026 · Windows PC · `work/equipment-1229`, from `f7cafaa65`

The first thing I saw on the way to the garden was a yellow disc with no number. A white plate hid the red pair. Looking back from the grass I could see green and blue, with the same problem.

![The rack from inside and from the garden. The yellow 15 and green 10 plates are above the red 25 and blue 20. A much smaller white pair sits on its own peg.](plates.webp)

The 25 and 20 kg plates now sit low on opposite ends of the stand. The 15 and 10 kg stacks sit above them. I gave the two white plates a short peg of their own, a smaller diameter and a weight of 2.5 kg each. The plates on the working bar still follow the separate [training loads in pounds](../../../../assets/js/home-scene/gym-props.mjs).

![Left, three views before the change. Right, the same views with marked weights, a dark stationary bike with a covered drive, and the timber rower with a fan grille.](compare.webp)

I kept the timber rails, the wheel centres and the green in the enamel. The bike gained a covered drive, a saddle with a cushioned edge, a resistance knob and a tilted display between the grips. The rower has a fixed guard over the turning fan, metal runners and a display above the drum. Both dials show a resting position. The training board still carries the workout numbers.

## With someone on the machines

![The lizard on the stationary bike and seated on the rower. The tip of the tail crosses the near rail.](using.webp)

The [native checks](../../../../test/gym-equipment.test.mjs) followed five figures over 96 poses per machine. On the bike the closest hand and foot targets stayed 76 and 56 mm from the added parts. On the rower the distances were 60 and 82 mm. These measurements cover contact targets only. In the rowing view the lizard's tail crosses a rail. The tail still needs a separate pose.

## Cost and scope

The [equipment module](../../../../assets/js/home-scene/deferred/gym-equipment.mjs) goes on the decoded gym before its materials are prepared. Two static meshes replace five. The moving parts keep their original transforms. A single 1024 × 256 texture holds all the numbers and dial markings.

I inspected eight matching cameras in Chromium at 1200 × 810, Photoreal, December 25 at 4:15 pm in La Jolla. In the first view the draw count moved from 1,802 to 1,790. Three closer views needed one to four extra draws because both batches span the room. Across the eight views, triangle submissions grew 0.59–2.43%. Removing hidden surfaces brought the added meshes from 17,892 to 11,684 triangles. Assembly took 31 ms in the last capture. A single visit does not establish a frame rate.

Run `node --test test/gym-equipment.test.mjs test/gym-cardio.test.mjs` from the checkout. The comparison used local browser overrides on port 8080. Full frames, camera reports and scripts stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-equipment`.
