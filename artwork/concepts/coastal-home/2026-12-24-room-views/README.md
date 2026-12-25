# The room I am in and the room I am looking at

24 December 2026 · W2, W7 and W8

## The decision

Sirui asked for “3D-related improvement” and a check on performance on December 24. Three small questions remained from the December walkthrough. Can someone see where Sirui is while looking into another room? What does full screen show during the soak? How much work does the browser repeat when the roof opens?

## The views

![The older room list on the left and the new list on the right. The new header identifies Onsen as the view and Cave study as Sirui's room.](rooms.webp)

At 390 × 844, 1:20 pm in La Jolla, the visitor has chosen the onsen while Sirui works in the study. The room list scrolls under the two labels. When the rooms coincide there is one name. These are settled captures of the same destination, with normal motion on the left and reduced motion on the right.

![The older 4:15 pm view, with a slatted screen in front of the bath.](screen.webp)

![The closer view past the slats, with the face above the steam and the lamp at the edge.](soak.webp)

The same Saturday at 4:15 pm, 1280 × 800, in native full screen. The lens position changes with the aspect ratio. The screen, light and steam remain in the room.

![Six runs. Compiles go down, times overlap.](work.svg)

[Six runs in order](work.csv) · fresh Chromium processes against local Docker, 1440 × 1000, RTX 3080 Ti via D3D11. The local probe supplied either the original or revised controller and warm-up module. Both counted calls with explicit roots inside the batched shader preparation loop. It recorded the opening study and then a press on Whole home. Counts in the plot are the difference between these observations. The first frame has its own clock. The destination clock ends at room selection, before the roof finishes moving.

## The pause after selection

Four materials still had to link on their first moving frame. Timing the calls to WebGL's program log exposed the stall. The sandstone has four vertex colour channels on these pieces, the limestone three. The glass draws double-sided during the lift. The grass arrives with the garden. The new code prepares transparent copies with those attributes as the visitor opens the view and the planting streams in. The first frame still prepares the same seven original representatives.

![The maximum frame gap decreases on all three visits with prepared roof finishes. Selection can come later even as the lift finishes earlier.](lift.svg)

[Six more runs](lift.csv) isolate this change. Both arms already skipped the empty calls in the previous comparison. The control disabled only the additional moving finishes. The lizard avatar was fixed for both arms, Friday October 23 at 1:20 pm Pacific, 1440 × 1000, normal motion. Each used a new Chromium process. The timing runs had no shader instrumentation or screenshots. The following are medians of three observations per version.

| Clock                                                  |  Control | Prepared |
| ------------------------------------------------------ | -------: | -------: |
| 3D press to ready                                      | 20.299 s | 19.689 s |
| Whole home press to selection                          |  4.603 s |  5.705 s |
| Whole home press to settled roof                       |  9.421 s |  6.408 s |
| Longest animation frame gap during opening of the roof |  4.162 s |  0.197 s |
| 3D press through settled roof                          | 30.590 s | 27.311 s |

The last prepared run took 8.520 s to settle. The UI waited longer before selection in two pairs, but the lift finished sooner in all three. The gap is the longest interval between animation frame callbacks from the click through the settled check, including partial intervals at the boundaries. An observer checked for both roof groups fully raised and no moving pieces every 90 ms. The total also includes the script opening the menu. The host was shared and did not hold load constant. There is no physical phone measurement here.

## What I would keep

I would keep the two locations, the closer shot and the smaller amount of work. The opening pass went from 482 targeted calls to 245. Whole home added 499 calls in each control and 84, 85 and 84 after the change. Every run returned 451 additional material occurrences. This counts calls to Three's compile function, which can return cached materials. It does not count new driver programs.

For the empty-call change alone the median first frame was 20.484 s before and 21.634 s after. Median press to selection was 5.274 s before and 5.663 s after. One preliminary pair had been slower too (4.728 s and 6.164 s). Three runs per version, an unpinned avatar and changing host load leave the cause unresolved. The `files` milestone includes parsing, shader preparation, texture upload, fades and attachment. One extra trace had the models parsed within 0.3 s but spent about 3.7 s between queueing and program readiness.

I would also keep the additional preparation during the press. It removed the multi-second gap here without adding first-frame materials. Keep the fades and measure on integrated graphics next. A 197 ms pause is still visible.

## Record

Run `node artwork/concepts/coastal-home/2026-12-24-room-views/measure.cjs` from the site root with Docker serving port 8080 and the repository's Chromium installed. It prints the six rows of the second comparison. The probe pins the avatar and substitutes the control in memory. Serve the same checkout as the one on disk.

Append `fallback` to the command for a separate failure test. A simulated exception on submission and a rejected readiness check originally left the camera in the study with two page errors. With the guard in place the roof opened and settled without either error. The check exercises optional preparation while the real WebGL context remains available. Keep it out of the timing sample.

`main`, starting at `83b61018f`. Full-size views and scripts live at `C:/dev/site-takeover-worktrees/tools/out/20261224-house/`. See `soak3.cjs`, `bath-study3`, `bath-final`, `bath-night`, `counts.cjs`, `counter.cjs`, `counter.log` and `detail.log`. Other checks cover 1440, 1280, 768 and 390 widths at 4:15 pm Saturday and 8:05 pm Friday. Phone widths are browser emulation. Night lounge, sleep and physical phone checks are still open.

## Integrated graphics and the entrance, December 24

The first adjacent pair on the Windows desktop's Intel UHD 770 gave a 6.55 s longest gap without the extra finishes and 5.50 s with them. The lift settled in 22.79 and 19.70 s respectively. The next trial timed out, and a later control lost its WebGL context during the lift. The desktop GPU's 197 ms result does not predict this case. A single completed pair and an interrupted run do not establish a speedup on Intel.

| Run                                  | First frame |  Ready |          Selection | Settled | Longest gap |
| ------------------------------------ | ----------: | -----: | -----------------: | ------: | ----------: |
| Original 1                           |      24,911 | 26,136 |             14,246 |  22,791 |       6,552 |
| Prepared 1                           |      23,241 | 25,485 |             17,195 |  19,703 |       5,497 |
| Prepared 2, after deferring wildlife |      23,348 | 25,457 |             15,840 |  19,828 |       3,906 |
| Original 2, after deferring wildlife |             |        | WebGL context lost |         |             |
| Original, low tier                   |      18,706 | 20,601 |             14,747 |  22,163 |      10,056 |
| Prepared, low tier                   |      21,124 | 23,058 |             12,345 |  16,138 |       4,173 |

The two low-tier visits used the integrated scene and `VISUAL_QUALITY=low`. Both finished without losing their context. The longest interruption was still over four seconds with the extra preparation. The first view also appeared later. A single pair does not establish stability or justify selecting this tier for every Intel visitor.

All times are milliseconds. The first two columns start with the 3D switch. The last three start at Whole home. During development two intervening attempts failed to finish or lost the evidence callback. The [runner](measure.cjs) now records context loss. To select an adapter in Windows Chromium set VISUAL_ADAPTER_LUID to the two decimal adapter ID words, comma separated, and VISUAL_EXPECT_GPU to an identifying substring such as UHD Graphics 770. Chromium selects the adapter for that run. The runner checks the actual renderer after sampling and makes no system preference changes.

Separately the entrance walk in [these actions](entrance.json) started 818 ms after the Walk command on the desktop. After a 1.1 s forward key press the 1440 × 900 sample gave 33 frames at 141 ms median and 184 ms p95, with 3,384 draws and 4,607,688 triangles at the last sample. Other work was running. The [earlier coverage study](../../../../docs/evidence/pc-review-2026-12-13/b7-coverage-desktop.md) explains why a global switch for the refraction pass would change the spring water. Keep the visible water and measure the hidden surfaces separately.

## The first steps past the gate

About two metres into the walk, the character enters the light of the garden seat. The renderer had prepared the head cut and the indoor material. The garden seat is the only lighting group that adds a point shadow. A trace caught six synchronous calls to `getProgramInfoLog` on the eyelids, the collar, two face materials, the hair and the shirt in the same frame. The clipped eyelid program keys differed at `-point-shadow`. Binding the exterior materials during character setup still gave a 4.33 s gap.

Opening Main entrance now submits the clipped garden variant alongside the scenery. The normal material pointers are back in place before polling the driver, and no part of the route waits on the extra submission. The lamp stays on the same circuit and the picture still has its shadow. A trace of that trial found the shadow variant in the preparation calls and no body program logs over 80 ms during the walk. One 217 ms wait remained for a seal.

The timing runs below omit the driver hooks. Each used a new Chromium process at 1440 × 900 on the RTX 3080 Ti, the same lizard shirt and the same Friday at 1 pm Pacific. Each crossed into the garden after holding W for 1.1 s. Only the extra entrance submission differs between the two arms. The control was first and last. Times are milliseconds. The first two columns start at the 3D and Walk commands respectively. The frame columns cover the last 120 moving frames, including the approach. Draws are for the last frame.

| Run        | Ready | Walk | Distance (m) | Median | p95 | Longest | Draws |
| ---------- | ----: | ---: | -----------: | -----: | --: | ------: | ----: |
| Original 1 | 24654 | 1109 |         2.37 |     78 | 208 |    5342 |  3432 |
| Prepared 1 | 22301 | 1145 |         2.27 |     95 | 164 |     264 |  3415 |
| Prepared 2 | 24007 |  816 |         2.24 |     68 | 159 |     241 |  3419 |
| Original 2 | 21246 |  880 |         2.27 |     72 | 199 |    6516 |  3514 |

The two long freezes disappeared. The median moved in both directions, and a quarter second hitch still matters. This is early evidence on a shared desktop. The run includes a 3.3 s pause at the gate and 1.7 s after Walk. Integrated graphics and phones remain separate checks.

One [immediate walk](steps-immediate.json) used the prepared arm with no scripted waits after opening the entrance or entering Walk. A 1.1 s press stopped at z = 32.268 m, just outside the garden boundary at 32.21 m. A 1.38 s press covered 2.89 m and finished at z = 31.551 m, across the boundary. Walk started in 2.20 s. The longest gap over 119 frames was 808 ms with a 104 ms median. This was one separate stress check during a build and test run. Keep the 808 ms hitch open. Y19 still needs fewer draws.

For a repeat run, set `$dir` to this folder, keep the Docker site on 8080 and run from the repository root. [Steps](steps.json) records the action sequence. The [control](steps-original.json) and [warm](steps-warm.json) edits apply in memory to the checkout at `909bf9ce4`. Keep the raw log as well as the returned frame sample. A late browser resource list can overflow and is unsuitable for counting the initial fetches.

```powershell
$dir = "artwork/concepts/coastal-home/2026-12-24-room-views"
foreach ($run in "original1", "warm1", "warm2", "original2") {
  $arm = $run.TrimEnd("1", "2")
  node bin/lab_scene.cjs ".jekyll-cache/visual-qa/steps-$run" --base=http://127.0.0.1:8080/ --w=1440 --h=900 --clock=2026-10-23T13:00:00-07:00 --live --live-paths=assets/js/home-scene "--patch=$dir/steps-$arm.json" "--actions=@$dir/steps.json"
}
```

## The first room’s transfer allowance

The first-scene test now includes the character contact file (6,346 bytes) and the table index (6,367 bytes), both compressed with gzip at level six. Its estimate on `909bf9ce4` is 4,168,742 bytes against 4,194,304. This is the [fixture’s](../../../../test/test_coastal_assets.py) input budget, including the index even when no one is eating. It does not measure all network traffic. Contact data loads alongside the character, whose identity is still checked against both sources. The table index waits for the matching meal or its preview. The test in [dining.test.mjs](../../../../test/dining.test.mjs) covers a later meal and two calls while the request is pending.
