# Light through the desk lamp

December 28, 2026 · [The study](../../../../docs/todo.md) · Windows

At four in the afternoon, the desktop caught a pool of warm light while the linen above it looked grey and closed. How much of the lamp needs to show through the cloth?

![The old grey shade, the first opening with a bright white lining, and the final warm shade with three thin supports around the socket.](lamps.webp)

## What changed

The left view shows the original. Opening the top made the inside so bright that it washed out the collar in the middle view. I kept the opening, darkened the liner, added the three wire stays and let less light through the binding at both edges.

The bulb, socket, stays and cloth draw together in one mesh. The base and arm stayed in place. The shade follows the existing light and its dimmer. I approximated transmission with a graded emission profile at the rings of the cloth. This adds one draw for the lamp in the main view and an eight-byte texture. The room uses the same eight light sources.

![The finished lamp in Photoreal, Pencil and Thermal at the same hour, each from its own camera.](drawings.webp)

## Checks and limits

I ran the desk at 1100 × 690 and 390 × 844 in Chromium. The daylight profile used the lizard at the original desk position. The shade reads as a pale outline in Pencil. The Thermal portrait camera leaves it out of frame. These checks cover the lamp. Separate work on the screens and figure can change the rest of this view.

The native-model test checks the opening, the dimmer by day and night, and the untouched indices of the rug, books and ceramics that shared the original linen mesh. It also moves the light to make sure the original mesh survives an unexpected fit.

The comparison used branch `codex/local-1228-lamp` at base `a34f6ade1` and the same profile camera for all three stages. The capture script and full-size images are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-study-lamp`.
