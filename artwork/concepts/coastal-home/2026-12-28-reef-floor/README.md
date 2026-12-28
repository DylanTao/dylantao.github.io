# What holds the kelp

December 28, 2026 · Little La Jolla

From a metre above the sand I could count the little domes, one for each pair of stems. Farther out they looked like pots. I broke up the bottom with sloping shelves and smaller stones. The clear lanes between the stands leave room to follow a school of fish.

![From the same three positions, the isolated rocks on the left become low ledges on the right. The last pair looks along the bottom in deeper water.](reef.webp)

The grains used to rise from a single height under the swimmer. Now each one follows its own patch of sand, even as the current carries it sideways. A small depth map follows the same diagonals as the drawn bed. It also carries the contact shade at the foot of the stones. This is an interpretation of the cove. The individual rocks are procedural.

[The construction timings](cost.csv) come from a fixed sloping bed in Node on the PC. I alternated the builds, warmed up five times and kept seventeen samples of each. Writing the kelp directly into its final buffers brought the median from 30.29 to 21.07 ms in full detail and from 9.15 to 7.66 ms in compact mode, including the new rock. The plant buffers matched byte for byte. The reef still uses six draws. The map costs 311,348 bytes or 175,552 in compact mode. These numbers cover construction only. Frame time and steering still need a phone.

## Coming up for air

![The same wave seen at eye level, then 2.3 seconds after surfacing. On the left the reduced-motion view has three drops stuck in the sky. On the right the glass clears.](surface.webp)

With reduced motion, the clock that drains the drops stays still. The waterline now follows the eye and the drops stay off the glass. Ordinary motion keeps the draining film.

![After a failed download at the same depth, the left view shows the horizon. On the right, the retry brings the reef into view.](retry.webp)

I interrupted the first request for the underwater scene. Chromium remembered the failure for that address. Five seconds later a visitor still near the water gets one fresh request. Two failed requests leave the site quiet until the visitor leaves the water and comes back.

## Following the grass

![Across the top, starting Walk at the very same spot used to put the visitor on the patio. The label now stays on Workout garden. Below, a step onto the paving and back changes the label twice.](turf.webp)

The garden and patio share the same outdoor light. The material under the visitor’s feet tells the map when they cross the curved edge of the lawn. Holding F opens full screen once. Escape closes the room map first. A fresh press leaves the view.

[Browser checks](../../../../test/visual/desk-scene.spec.js) cover the swim, room label and keyboard. [Slope checks](../../../../test/pacific-diving.test.mjs) cover grain height, gaps, contact shade and freeing the depth map. The local `2026-12-28-reef-floor` folder keeps the full comparison, cameras, failed allocation trial and measurements.
