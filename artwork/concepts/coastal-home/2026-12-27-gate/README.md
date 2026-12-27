# Through both doors

December 27, 2026 · 3D-F and 3D-A

The [first entrance walk](../2026-12-25-walking/README.md) fixed the route for a visitor pressing V from orbit. I tried to take the same walk after choosing **Rooms → Main entrance**. The first view was good. I could see the garden and the opening. Holding W gave me a close view of a wall.

![Left, the original walk gets closer to the wall until the wall fills the picture. Right, the new walk starts looking down at the stair and ends with the hearth and pool in view.](descent.webp)

The garden portrait looks diagonally across the stair. When the visitor starts walking from that untouched view, the [walking controls](../../../../assets/js/home-scene/walk-controls.mjs) now use the same line as direct entry. The feet start 10.5 cm farther inside the stair width. The eyes look through the lower door. From there, the visitor steers.

The left column starts at `6b957265d`. The right column uses the same clock, October 23 at 14:45 in La Jolla, and the same four presses of W in Chromium at 1280 × 800. The old walk reached x = −1.35 m and z = 11.73 m. The new one reached x = −0.005 m and z = 9.24 m. The ceiling still fills part of the view under the beam. The comparison checks the route. The two cameras are on different paths.

## A turn is a choice

![Left, looking away from the stair toward the hillside. Right, the same hillside immediately after entering Walk.](look.webp)

I turned toward the hill before pressing Walk again. The heading stayed at −3.936 radians and the pitch at −0.378. In the [tests](../../../../test/coastal-walk.test.mjs) a turn counts even if it has only just started. The displayed angle and the target angle both have to match the original view to get the straight path. A return to a saved walk keeps its own position.

The [native test](../../../../test/walk-flight-native.test.mjs) checks that the two ways in share one starting position and direction. It then walks down past both doors and back up the stair at 10 and 60 steps of the simulation per second, and runs the round trip at 30. Every step checks ground support and collision against the delivered house.

## A narrow window

![At 390 pixels the path goes through to the hearth. In the first frame part of the keyboard hint peeks out from behind the toolbar.](portrait.webp)

At 390 × 844 the same four presses ended at x = 0.005 m and z = 9.24 m. The first frame brought up a different problem. When Jump appeared, the top row wrapped onto the instruction it was meant to explain. The last two letters of “look” stuck out on the right.

![At left, a keyboard window before the change. In the middle, the instruction fits below the buttons. At right, the touch hint describes the two thumb controls.](controls.webp)

In a narrow window the button labels stay and the key caps disappear. The shortcuts still work. A [resize observer](../../../../assets/js/home-scene/world-fullscreen.mjs) follows the height of the toolbar only while it is visible. The hint moves down with a second row and can wrap within the window. The [fullscreen tests](../../../../test/coastal-fullscreen.test.mjs) cover the change of height, leaving and coming back.

The native fullscreen captures used 390 px with a mouse and keyboard and with touch emulation. The two control checks used 13:00 to compare the layouts.

I used the fullscreen fallback to resize the window from 320 to 1280 px. Some checks temporarily showed extra buttons together to stress the layout. The first attempt allowed 44 px for the appearance control. When I raised the base text size to 20 px the control grew to 55 px, overlapping the bar by a pixel. Its allowance now grows with the text. [Fourteen measurements](clearance.json) show a gap below the bar and room beside the appearance control of at least half the base text size in both input modes. The replay files and captures stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-gate/`.
