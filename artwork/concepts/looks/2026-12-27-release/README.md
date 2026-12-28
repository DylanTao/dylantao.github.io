# When the pearl clears the rim

One camera sees the cup thirty times a second and another sees it 120 times. On the same pour, where should the sixth pearl be after three fifths of a second?

On my desk the two answers were almost 21 px apart. The mug had already been moving in 120 steps each second. At 30 Hz it could take four steps, release a pearl on the fourth, then give it all four steps of flight. I put the hand and each loose piece on the same clock. That gives a pearl one step of flight on the tick it leaves. Duh still takes over when rolling through a spill. The liquid solver runs at most once each display frame.

## As the drink falls

Read each row from left to right. The earlier 30 Hz replay is on the left, the corrected 30 Hz replay in the middle and the corrected 120 Hz replay on the right. Each row freezes the same time after pickup, at 400, 567, 600, 867 and 1,233 ms. Watch the pearl crossing the stream and the ice over the left edge of the coffee. The ripples and the outlines of the pools can still differ.

![Berry tea poured over the paper slips at five instants and three settings.](tea.webp)

![Iced coffee at the same instants. The second cube used to reach the spill early.](ice.webp)

## Following each piece

I replayed the same keyboard lift at 30, 60 and 120 Hz inside the working WebGL mug. I used the same minute, geometry and recipe in each comparison. At each shared instant I measured the distance between the two three-dimensional positions in desk pixels, stopping at the first recorded contact for either piece. I marked the instant its underside reached the surface inside the collision step. I ran the earlier version, the new one twice, then the earlier one again.

| Drink       | Display | Largest difference before | After | First contact samples that differed before | After |
| ----------- | ------: | ------------------------: | ----: | -----------------------------------------: | ----: |
| Berry tea   |   30 Hz |                  20.98 px |     0 |                                    5 of 12 |     0 |
| Berry tea   |   60 Hz |                   8.71 px |     0 |                                    4 of 12 |     0 |
| Iced coffee |   30 Hz |                  21.34 px |     0 |                                     2 of 5 |     0 |
| Iced coffee |   60 Hz |                   7.40 px |     0 |                                     1 of 5 |     0 |

All 17 release times stayed the same. The first touch fell in the same display interval across both corrected runs. In one run a berry pearl touched 0.12 px away from its reference point. After contact a deeper film cushions a rebound. Counting the end of the bounce as the landing would have flagged two pearls in an earlier check. The largest liquid accounting error in the corrected traces was below 0.000003 of a cup. This checks timekeeping within the simulation. A filmed pour is still needed to judge how closely it matches a real drink.

## Cost on this PC

I alternated the two versions on the RTX 3080 Ti, once in each order for each cold drink at each size. The table gives medians over four visits per version and size. First contact is the first wet frame. The next columns summarise CPU time for the 95 frames that follow. The 390 px test slows the CPU fourfold and still uses the desktop GPU.

| Width   | Version | First contact | Mean after | 95th percentile after |
| ------- | ------- | ------------: | ---------: | --------------------: |
| 1440 px | Earlier |       2.50 ms |    1.46 ms |               2.80 ms |
| 1440 px | Current |       2.80 ms |    1.46 ms |               2.65 ms |
| 390 px  | Earlier |      31.25 ms |    7.61 ms |              21.15 ms |
| 390 px  | Current |      25.20 ms |    6.79 ms |              18.85 ms |

Run-to-run variation is large. The slow-device cost target stays open. The frame schedule of the puddle, the choice of drink and the reduced-motion pour are unchanged.

Local scripts, individual traces, sampled stills and frame costs are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-release/`. The earlier mug is from `09c1467cc`.
