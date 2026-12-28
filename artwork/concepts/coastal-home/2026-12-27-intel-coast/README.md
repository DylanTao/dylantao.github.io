# How long does the bluff take on the integrated GPU?

I kept the original cliff and leaves. With the gentler cut I could see a small improvement in the time to draw the stone. The scene was still slow. At the nearer of the two offshore cameras, the slowest frames took longer.

![The original coast on the left and the first reduction on the right, seen from the house and two positions over the Pacific.](offshore.webp)

## A second device

I repeated [the earlier distance trial](../2026-12-27-far-flight/README.md) on the Intel UHD Graphics 770 in the same PC. Chromium reported the adapter through WebGL. I selected it for that browser process only. These are instrumented intervals on this machine, with the full scene, the cliff draw timers and a small repeated yaw. The numbers include browser scheduling and any waits for the GPU.

| View        | Geometry | Median frame | 95th percentile | Two cliff draws |
| ----------- | -------- | -----------: | --------------: | --------------: |
| Offshore    | Full     |     707.5 ms |        1,419 ms |        68.92 ms |
| Offshore    | Gentle   |     690.0 ms |        2,191 ms |        62.45 ms |
| Farther out | Full     |     663.0 ms |        1,694 ms |        59.25 ms |
| Farther out | Gentle   |     650.0 ms |        1,464 ms |        52.79 ms |

At 1440 × 900 and 3 pm in the June scene, each camera repeated four groups of 24 timed frames per version, in full, gentle, gentle, full order twice. The last column adds the two median GPU draw times. There were 384 frame intervals and 2,566 individual draw readings.

The two cliff surfaces and two groups of leaves all matched the earlier vertex counts, index counts and sampled positions and indices. At the nearer offshore camera the first full frame reported more scene triangles than the return to full. I used the return frame in the comparison. The two full pictures matched pixel for pixel there and at the other two cameras. The gentle version changed 29, 9 and 2 pixels respectively by more than 32 levels in any channel in those three views.

The median interval fell about 2% in both views. Saving that little with a mixed tail would still cost 76,729 extra bytes for the four index buffers before request overhead. I would first try reducing the work in the rest of the view. The original geometry stays on the site and the fixed cliff splat remains conditional.

The comparison runs on local main at `ca3ebee92`. The script, sampled signatures, both index sets, captures and frame timings are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-intel-coast/`.
