# The first walk from the gate

December 25, 2026 · W2 and Y19 · [The lighting arrays](../2026-12-25-gate-draw/README.md)

What happens between asking to walk and taking the first step? A visit to the public site gives a different answer from the lab. The lab loads all the room details early. On the public path, entering full screen can start fetching furniture and preparing collisions while someone chooses Main entrance.

## Where the browser waited

I traced a public walk in Chromium on Windows at 1920 × 1080 with the RTX 3080 Ti and D3D11. At 1.81 seconds after the probe started, the warm-up queue spent 275 ms in a program log call. The browser trace shows 266 ms in a GPU command wait within the same task. The call came from preparing a program's uniforms. The last visible material on screen at the time does not identify that program.

In 15 frames after walking, the transmission target and the main image each took 17,940 opaque draws. The spring water, pool and glass still use the full refraction pass. The timings below cover changes to preparation only.

## What changed

- Once the driver is ready and both the uniforms and attributes have been read, a weak map remembers the exact program and handle. A new room can reuse that result. New handles and incomplete links still go through the queue.
- When a finer chair or another piece of furniture arrives, only the waiting copies prepare their programs with the house lights. A level released while waiting leaves the batch too. The earlier chair stays in view until the replacement is ready.

## Four walks

These [visits](walks.json) used fresh browser processes in the order shown. Each opened full screen, chose Main entrance, asked for Walk immediately, stepped forward and paused for 4.6 seconds. All reached the garden with the requested 640 × 360 reflection active. The Lizard, clock and viewport stayed the same. No page or console errors were reported.

| Visit      | Calls to compile roots | Links resolved | Repeated links | Walk request to active | Full screen to step | Longest frame |
| ---------- | ---------------------: | -------------: | -------------: | ---------------------: | ------------------: | ------------: |
| Original A |                  1,390 |            546 |            374 |                 8.73 s |             11.65 s |        260 ms |
| Revised A  |                  1,263 |             39 |              0 |                 8.42 s |             10.31 s |        391 ms |
| Revised B  |                  1,260 |             39 |              0 |                 8.19 s |             10.65 s |        434 ms |
| Original B |                  1,596 |            663 |            492 |                 8.23 s |             11.51 s |        358 ms |

The counter begins after the first embedded view. A link is a call to resolve a ready program in the queue. Repeat counts cover only links seen within that window. The revised queue can also reuse links from the embedded view. A call to compile a root can find every program it needs in the driver's cache.

From the request to open full screen to the first forward input, the two revised visits were roughly one second quicker. Part of that interval is the browser finding and opening the controls. Walking still took over eight seconds from the Walk request. The slowest frames were longer in the revised pair. The sample covers the last 120 moving frames and includes the transition. It gives no evidence for a higher frame rate.

## What the Walk button waits for

I repeated the route after the lighting bake on `e7bfee36a`. The [five traces](phases.csv) mark the first batch of eleven arrivals, the start of collision work, the return from sending the geometry to the worker and the first field ready around the visitor. The batch overlaps the wait for the rooms. Adding those columns would count part of the visit twice.

| Visit             | Walk request to field start | Eleven arrivals in the shader queue | Field start to ready | Walk request to active |
| ----------------- | --------------------------: | ----------------------------------: | -------------------: | ---------------------: |
| Current A         |                     8.641 s |                             3.840 s |               222 ms |                8.864 s |
| Group quick links |                     5.161 s |                             3.992 s |               913 ms |                7.776 s |
| Skip two passes A |                    11.414 s |                             4.525 s |               629 ms |               12.044 s |
| Skip two passes B |                     8.696 s |                             4.300 s |               242 ms |                8.971 s |
| Current B         |                     7.645 s |                             3.634 s |               200 ms |                7.847 s |

The current version spent 24 to 25 ms sending geometry. Most of the wait came before the field builder started. The next useful measurement is the time spent waiting for the driver and uploading textures on the last two arrivals.

Two experiments stayed in the browser harness. One grouped up to four ready links within a 3 ms budget. That single visit resolved 38 links and paused for a further 1.7 seconds between the first ready field and active walking. The other moved the hot spring’s stone shader ahead of the first material preparation and skipped whole-scene submissions at the entrance and outside when the neighbours were ready. It saved two submissions and still resolved 32 links in each run. Both visits took longer than the current pair. All five reached the garden with a live 640 × 360 reflection and no page or console errors.

The CSV timestamps use the browser clock from just before full screen. The Walk duration uses the host clock from the button request until the walking class is visible. The step comes after that check. The original probes, captures and event logs are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-first-step/walk/`. Use `phases.cjs` for the current and quick-link runs and `stone.cjs` for the two skipped-pass runs, with the CSV visit name as the argument.

## Did the rooms change?

After integration and a fresh lighting bake, I compared the study, exterior and coast at 160 metres twice for each version. Eight of the twelve comparisons matched exactly. The other four each differed at one pixel by a single channel step out of 255. All twelve passed pixelmatch at 0.1.

## Repeat

Run the [walk probe](walk.cjs) from the checkout with Docker on port 8080. It supplies the three original modules from `14c93de86` for each control and uses the checkout for the other visits. The timing run preceded the independent pencil shader merge and lighting cache refresh.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-first-step"
foreach ($name in "base-A","revision-A","revision-B","base-B") {
  node "$job/walk.cjs" $name
}
```

The original captures, browser trace and earlier trials are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-first-step/`. An exploratory lab visit with a failed resource request and one intermediate run that overlapped other rendering are excluded from the table.
