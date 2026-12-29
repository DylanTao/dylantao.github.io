# The gate before the first step

I could open the house seven times on the desktop's Intel UHD 770. I couldn't start walking in any of those visits. In the last one the browser reported the loss before the trace even recorded the eleven rooms starting their shader work.

[The seven visits](gate.csv) separate the time to open the first room from the attempt to walk. Every run used a fresh Chromium instance with ANGLE on D3D11. I checked the renderer string for each one. The browser ran headless with the adapter selected explicitly.

## What I tried

- The first visit used 1920 × 1080 at standard quality. At 1440 × 1000 even an explicit low setting lost the context. For the remaining visits I asked the site to choose the quality. Each started at standard.
- I tried submitting two materials per batch with two outstanding programs allowed before the next batch and a separate wait before the shadow variants. That cut the largest queue I saw after a poll from 15 in the low run to 3 here. Both visits failed. A smaller queue on its own buys no reliable entry.
- I also tried the previous stone shader, a 120 ms rest between idle draws during preparation, and Chromium’s default raster settings. All three lost the context. I kept the existing schedule.

## Reading the measurements

The largest gap is between animation callbacks ending during the eleven room batch. A gap can include time before the batch started. Missing columns mean the run never reached the measurement or no trace survived. The last run had no interval inside the batch. The scene and another canvas both reported a loss where the trace recorded their identities. There is no successful walking time to quote.

I used the [December 28 runner](../2026-12-28-gate-links/compare.cjs) with the checkout’s controller and warmup code, the same lizard, 1 pm on October 23, 2026, and the entrance destination. The first six runs requested GPU rasterization. The scripts, full event logs and available frame and shader traces are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-intel-gate/`.

## What Windows saw

Seven separate [display engine timeouts](https://learn.microsoft.com/en-us/windows-hardware/drivers/debugger/bug-check-0x141---video-engine-timeout-detected) appeared in the Windows Application log around those seven visits. I counted each watchdog report once, matching the initial and classified records by dump name. Of the seven classified Intel driver reports, four carried the label RINGHANG and three GPUPERF. The driver version was 31.0.101.3616.

For each run I added the browser's first loss timestamp to the original log's creation time. This gives a lower bound since the browser started after the log. The first Windows report followed that bound by about four to eight seconds each time. The timing and the second canvas going dark both suggest a wider graphics interruption. These records cannot identify a draw or explain why the engine timed out. I stopped the forced runs on this driver. On another Intel configuration, trace the GPU process from before entering full screen through the first step.

## Back at the desk

![The iced cup after recovery](cup.png) ![The empty cup and its spill after all three layers came back](spill.png)

When a context disappeared, the desk remembered exactly how much coffee I had spilled. I could see only the shadow. The drawing now stands in for the cup while its renderer is away. When the canvas comes back, it repaints the room reflected in the glaze, coffee and ice. The layers for the stain and its highlights recover their transparent backgrounds. The cup keeps its position and I get the same spill back even with motion paused.

The first fix left an opaque black patch under the coffee. Another capture caught the drawing fading across the rendered shark's eyes. Each pair of final screenshots taken before and after a controlled loss on the RTX 3080 Ti now has the same SHA-256. [The browser test](../../../../test/visual/desk-scene.spec.js) reads each layer separately at four widths. It also checks the pose, the drawing, the remaining drink and the area of the spill.

On retry the house starts a tier below the failed one. It used to be able to jump straight back to high after a run of fast frames. [The quality checks](../../../../test/coastal-quality.test.mjs) now cover the full visit, including a temporary drop below standard and a return to it. The original opening and recovery pictures are on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-desk-reset/`.
