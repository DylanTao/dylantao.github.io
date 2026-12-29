# Halfway through the kelp

On the swim out from the shallows, the last silver fish vanished before the next group came into view. Even on the clearest day, both groups were beyond the fog at the middle of the shelf.

![The same swim before and after, with full detail above and compact below. On the right silver fish cross the open water between the kelp stems.](shelf.webp)

I moved half of the shallow group out to the shelf. The water there is about six metres deep. Four fish in compact mode, seven in full, cross the lane at roughly four metres. Fewer silver fish now crowd the orange Garibaldi near shore. The deep group keeps its old route. The entire reef still takes six draws.

![A swimmer approaches a silver fish from 1.4 metres away, then 78 centimetres. At the original crossing point the fish have turned clear.](passing.webp)

## Checks

On Windows Chromium with an RTX 3080 Ti, I held the scene at 1 pm and the underwater clock at 3.62 seconds. The paired views above use the same camera at 1440 × 1000 and 390 × 1000. The swimmer looks offshore from x −5.5, z −53, 4.3 metres down. The narrower viewport uses touch emulation. I also checked the swim at 1280 × 800 and 768 × 1024.

For a separate motion check I sampled the rendered shelf depth at half-metre intervals and replayed two minutes of fish paths at 30 Hz, with the eye at x −5, z −55.6, depth 4.3 metres. These are distances to fish centres. They measure how far the paths reach, regardless of which way the swimmer looks.

| Detail  | Nearest silver fish before | Middle group after | Least height above bed |
| ------- | -------------------------: | -----------------: | ---------------------: |
| Full    |                    12.45 m |        0.32–3.32 m |                 0.70 m |
| Compact |                    12.58 m |        0.32–3.15 m |                 0.84 m |

The clearest water reaches 11.8 metres. The other fish followed their original paths in all 3,601 samples per detail level. This checks the placement of an illustrative habitat. Steering and frame times on a physical phone remain open.

Run `node --test test/shelf-shoal.test.mjs test/pacific-diving.test.mjs` for the three viewing distances on a sloping test bed, the swimmer crossing and the draw counts. The browser frames, `visit.cjs`, `observer.cjs` and measurements comparing `43d80a48a` with `work/shelf-shoal-1228` stay in `site-takeover-worktrees/tools/out/2026-12-28-shelf-shoal` on the PC.
