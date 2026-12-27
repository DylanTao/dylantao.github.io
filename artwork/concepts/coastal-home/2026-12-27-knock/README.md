# A change of mind at the study door

December 27, 2026. Windows PC, Chromium, 1440 and 390 CSS pixels. Starting point `5bb325561`.

## While the house loads

![Before. Walk still has a progress line. The loading notice covers the hint about the library ladder.](waiting.webp)

Open Whole home in full screen and press V. Before Walk arrives, press 1 to visit Cave study. The desk comes into view. In the first recording the Walk request stayed live for the entire 15-second check, with its loading notice sitting on top of the ladder hint.

![After. Walk here replaces Walk, and the ladder hint has the line to itself.](room.webp)

The map already cancelled an earlier request when someone chose a new room. I put direct room visits through the same step. A visitor can change plans with a number key, a click on the house, a zoom across a room boundary or Look around. Back inside follows the daily routine again.

The browser held the actual Walk download until the new room was on screen. Releasing it left the view in the study with keyboard focus on the canvas. A new V was necessary to start a walk.

## Two rooms with one floor

The first try at walking landed in Cave library. Both rooms share a floor, and a visitor could stand safely in either one. In the geometry check the first clear spot for the study was at world X and Z of -9.97 and 3.26 metres, on the library side. The next was at -10.24 and 3.62, on the study side. The first three clear spots for the library landed in the study.

The walk now checks which room owns the position after the collision solver finds support. If a point is across the boundary, the search continues. The ten room choices all have a supported spot in the selected room in the delivered house. The same check covers the wider fallback search. Named standing places and the entrance keep their own directions.

![First step in the study at the narrow width, with the desk, shelves and touch sticks.](walk.webp)

The browser waited for a complete collision field and a settled, supported position in Cave study. The small view uses a desktop browser emulating a phone. The ceiling near the left edge still has scattered dark dots in that capture. Check the light and depth buffers there before adjusting the material.

## Repeating the check

Use the public Playwright case `coastal home: a room shortcut supersedes a Walk still loading` and the delivered mesh check in `test/coastal-walk-native.test.mjs`. The local Windows folder `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-knock` holds the original screenshots, traces, failed attempts, candidate positions and test logs.
