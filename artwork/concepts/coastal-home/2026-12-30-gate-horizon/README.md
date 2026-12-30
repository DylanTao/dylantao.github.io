# Sun on the lift glass

Look from the beach toward the lift at dusk. With the car upstairs, the dark floor of the pit shows through the glass. From a step away, the floor is still there but both the sill and the head have disappeared. I could see the button to call the lift. I couldn't tell if its doors were closed.

![Top row shows the original gate, the etched gate and the arriving car. Bottom row compares clear glass, the sun alone and the sun with an edge on either side of the joint.](glass.webp)

A sun alone seemed to hang in the air. The two narrow satin edges give it a surface. The horizon sits 1.18 m above the landing, split between the two inner panes. Each half moves 54 cm with its door. The outer panes stay clear.

## Look back at the sea

![Views from inside the lift at dusk and noon. The middle pictures show the closed gate below the horizon as the lift begins to rise. On arrival the camera still faces the stone.](reverse.webp)

The first edge ran up through the view. I tapered it out between 1.30 and 1.44 m, below standing eye height. The shader prints on one face of the original glass. It adds one shared material variant for the inner pair. It uses the existing glass draw, geometry, blending and collision planes.

After watching the ocean, I stepped out upstairs still looking at stone. The top door faces a different direction. Walk leaves you in charge of where to look. The next check is how to spot the turn into the bar at night.

## Repeat the two trips

Start the site at port 8080. In the repository root, set `NODE_PATH` to the absolute path of `node_modules`, set `CALL=1` and run `node artwork/concepts/coastal-home/2026-12-30-gate-horizon/doors.cjs <fresh-output-directory>`. Set `NIGHT=1` for the second visit. A preview of `bc8781a225` gives the original glass. The first sun was 8 cm lower with no seam.

[Noon](noon.json) and [dusk](dusk.json) record actual WebGL draws on this desktop in a 1024 × 640 Chromium window. The scene lab places the camera on the beach landing. From there the browser clicks Call lift, walks in with W, turns with the left arrow, presses E and checks that the rider has stepped out at the top. The camera settles over several frames. Small differences in camera position make a pixel subtraction misleading. The lab caption follows the daily routine.

The test in `test/cliff-lift.test.mjs` inspects the delivered shell. It checks the location and normals of both printed faces, the clear opening, the unchanged vertices and disposal of the shared material. The original glass stays free of the new shader away from this landing.
