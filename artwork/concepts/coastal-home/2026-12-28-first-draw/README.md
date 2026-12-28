# Two waits on the first drawing

December 28, 2026 · Brushwork and Cosmic cel

On the [seven visits](../2026-12-28-changing-networks/README.md) the loading bar could reach the end four seconds before the room appeared. The next visit traced that pause to two versions of the same shader. One reads the light from the room. The other uses that reading to draw on the screen. They were both waiting for the graphics driver on the first frame.

Both programs now join the house's shader queue. They use the same tone settings as the draw. Other looks skip this work. The last segment of the bar follows compilation, reflections and the first frame. The browser reports 100% and a ready room together.

| Look       | Longest pause before | Longest pause after | Room ready before | Room ready after |
| ---------- | -------------------: | ------------------: | ----------------: | ---------------: |
| Brushwork  |               4.08 s |              1.22 s |           23.12 s |          21.27 s |
| Cosmic cel |               3.23 s |              0.93 s |           22.71 s |          20.15 s |
| Photoreal  |               0.82 s |              0.68 s |           19.88 s |          20.41 s |

[Recorded runs](openings.csv) cover one fresh Chromium process per look and condition on this Windows PC with D3D11. The table uses the visits with motion on. The pause is the longest interval between browser animation callbacks from pressing 3D until the room is ready. Timings include a screenshot during loading and instrumentation for WebGL calls over 35 ms. Individual readings vary. Photoreal took half a second longer on its second visit. The change leaves its shader queue alone.

![Brushwork above Cosmic cel, each with the two shaders left until the first draw on the left and prepared earlier on the right.](rooms.webp)

A second pair used reduced motion and the built site, with only the early shader submission disabled on the left. Cosmic cel matched pixel for pixel. Brushwork’s strokes and the edges of the picture varied slightly, with an average absolute difference of 3.9 out of 255 per colour channel. The longest pause went from 5.11 to 2.52 seconds in Brushwork and from 3.72 to 0.98 seconds in Cosmic cel.

The first view still takes about twenty seconds. The trace also caught a wait for Brushwork's individual strokes and later for surface detail. W2 stays open.

## Repeat

The local archive in `site-takeover-worktrees/tools/out/2026-12-28-first-draw` holds the scripts, screenshots and timings. The baseline for `slow.cjs` is `4b6b1270d`. The trial used the two passes with the earlier bar. The final run uses the built site and the revised bar. Each run opens the study at 1:20 pm in a 1440 × 1000 window with the same avatar. `still.cjs` records the second pair. `first.py` compares the images and progress timestamps. Run `node --test test/print-look.test.mjs` and the “coastal loading” test in `test/visual/desk-scene.spec.js` for the queue and the completion signal.
