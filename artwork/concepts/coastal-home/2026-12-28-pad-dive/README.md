# The same button on both sides of a wave

December 28, 2026 · U1

A visitor with a controller could walk down to the beach and swim out, but the button that brought them back to the surface could not start a dive. At the upper left, holding A left the visitor looking down at the water. At the upper right the hint now names the button. The last two frames show a dive and a return to the surface.

![Above, the old control and the new hint. Below, holding A on the way down and again on the way up.](controls.webp)

A still jumps on land. In deep water it follows Dive, then Surface. The visitor has to release and press again to change direction. Jump disappears while floating where a dive is possible. The first attempt at a controller hint got overwritten by a second message from the room menu. Walk now owns both the advice in the shallows and the hint when Dive becomes available.

The desktop Walk test uses the standard Gamepad API with simulated buttons on Chromium. Starting on land, it counted one jump. It entered the water with the keyboard, dived with C, paused in orbit and returned to the same depth. Once back at the surface it held A for 2.2 seconds, released for 300 ms and pressed again. The visitor stayed afloat through the rest of the hold.

The shots use the scene lab for placement on the beach. Its clock caption stays on the activity at home. The physical controller and phone still need a check. The original upright body also takes up too much of the view when looking down.

Run the “Walk mode walks on the keyboard” case in `test/visual/desk-scene.spec.js` at desktop width. The local archive in `site-takeover-worktrees/tools/out/2026-12-28-pad-dive` includes the failure before the change and the overwritten hint as well as the passing run.
