# The gate before the first step

I could open the house seven times on the desktop's Intel UHD 770. I couldn't start walking in any of those visits. In the last one the browser reported the loss before the trace even recorded the eleven rooms starting their shader work.

[The seven visits](gate.csv) separate the time to open the first room from the attempt to walk. Every run used a fresh Chromium instance with ANGLE on D3D11. I checked the renderer string for each one. The browser ran headless with the adapter selected explicitly. A driver fault, a memory limit and the effect of the test environment are all open questions.

## What I tried

- The first visit used 1920 × 1080 at standard quality. At 1440 × 1000 even an explicit low setting lost the context. For the remaining visits I asked the site to choose the quality. Each started at standard.
- I tried submitting two materials per batch with two outstanding programs allowed before the next batch and a separate wait before the shadow variants. That cut the largest queue I saw after a poll from 15 in the low run to 3 here. Both visits failed. A smaller queue on its own buys no reliable entry.
- I also tried the previous stone shader, a 120 ms rest between idle draws during preparation, and Chromium’s default raster settings. All three lost the context. I kept the existing schedule.

## Reading the measurements

The largest gap is between animation callbacks ending during the eleven room batch. A gap can include time before the batch started. Missing columns mean the run never reached the measurement or no trace survived. The last run had no interval inside the batch. The scene and another canvas both reported a loss where the trace recorded their identities. There is no successful walking time to quote.

I used the [December 28 runner](../2026-12-28-gate-links/compare.cjs) with the checkout’s controller and warmup code, the same lizard, 1 pm on October 23, 2026, and the entrance destination. The first six runs requested GPU rasterization. The scripts, full event logs and available frame and shader traces are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-intel-gate/`. A useful next comparison is the same route in a window on the integrated GPU with a browser trace of the GPU process, starting before the move to full screen.
