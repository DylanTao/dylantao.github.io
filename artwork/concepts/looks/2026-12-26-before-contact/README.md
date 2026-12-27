# Before the first drop lands

December 26–27, 2026 on local `main`, compared with `b4d7cfa0d`. The [previous pour](../2026-12-26-duh-desk/README.md) set up the paper in flight. The first contact still took about ten milliseconds.

## Two pauses in one pour

The first time coffee touched the desk, the browser had to draw on two separate canvases. One darkens the paper beneath it. The other catches the light. Compiling the shaders ahead of time left both canvases waiting to bind the actual texture and geometry. Now the first drops trigger one zero-width draw on each canvas, one frame apart, after the grid is ready. Nothing is visible until contact.

A second pause followed as the browser made the sound of the stream. At first I let twelve drops leave the rim before preparing the loop. That brought contact down to 4.25 ms at the median on the desktop. On a slower clock, there were sometimes only four frames between the first drop leaving and landing. On one visit the sound still took 18.9 ms at impact.

A click turns the cup all the way over. The desk can start preparing the sound just after the first lift frame, which already has to measure the paper. It makes up to 75 of the 300 bubbles per frame. With a free drag the desk waits to see a stream. A short drip still has its own sound. Any work left finishes on the first audible splash. Nothing plays earlier.

![Across four desktop pairs the median first wet frame fell from 9.6 to 4.4 ms. The slowest frame now tends to come before the first drop lands.](flight.webp)

## What the comparison covers

[Eight pours in order](pour.csv) used separate Chromium launches on the RTX 3080 Ti with ANGLE D3D11, the same local site at 1440 × 1000, scale 2, and a keyboard lift at 07:30. Each pair reversed the order of the last. We timed the mug’s own update and draw submission from hover through the 95 frames after contact. GPU execution and page composition are outside that interval. The desktop was in ordinary use. Before each launch CPU load ranged from 33 to 66% and GPU load from 8 to 31%. Treat these timings as provisional under shared load.

The median cost of the first wet draw fell from 6.65 to 2.10 ms. The most expensive call to the pour sound fell from 6.55 to 0.40 ms at the median. The dry peak went from 6.35 to 7.10 ms. The peak across the full interval fell in three of four pairs. In the second pair, preparing the paper took 8 ms and the heaviest frame went from 9.6 to 11.2 ms. The 95 frames after contact averaged 1.38 to 1.75 ms in the new runs. Their median 95th percentile went from 3.15 to 2.90 ms.

[Two more pairs](narrow.csv) repeated the keyboard lift at 390 × 1000 with CPU throttling set to 4× before hover. The first wet frame fell from 34.0 to 22.3 ms and from 36.9 to 24.3 ms. The highest frame cost over the same interval went from 34.0 to 30.5 ms and from 36.9 to 31.9 ms. That is still a long frame. The desktop GPU drew both versions. Check physical hardware and the 2 ms contact target separately.

## What stayed the same

A separate fixed-step replay checked both layers at 460 × 480 and 340 × 420. Both were clear for all 14 airborne frames. At contact, one frame later and three frames later, all twelve comparisons matched byte for byte. The stream and first drip also matched the old samples exactly at 44.1, 48 and 96 kHz, with zero through six preparation frames and with fifteen. A listening review remains separate.

The scripts, original captures, frame logs, pilot comparisons and graph source stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-before-contact/`. See `pair.cjs`, `pixels.cjs`, `wave.mjs`, `throttle.cjs`, `summary.py` and `chart-final.py`. The fixed-step pixel check is outside the timed runs.
