# Compare two coastal house builds

Serve the main and candidate builds at different origins, such as two local ports. Give each build its own output directory when building Jekyll. Use the full homepage URL, including the base path when the build has one. The comparison runs against the bytes those servers send.

```powershell
node bin/compare_coastal_revisions.cjs --main-url http://127.0.0.1:8080/ --candidate-url http://127.0.0.1:4182/ --out .jekyll-cache/visual-qa/coastal-comparison-01
```

Add `--main-manifest-sha256` and `--candidate-manifest-sha256` when the two build receipts provide pins. The SHA-256 values refer to the exact served `assets/models/home/manifest.json` bytes. Use a new output directory for each run.

The public list comes from the stops on the Rooms slider. Its pictures load only when someone opens the chooser, so the test reads the stops from the page without priming the cold load. Older builds with a row of buttons still work. The comparison selects public styles through the same page choice as the slider and uses the lab controls for studies.

The console shows each build's main numbers and candidate-minus-main deltas. `comparison.json` keeps the homepage, manifest and compiled module receipt hashes, a per-file cold scene ledger and its digest, the actual GPU and browser, the published Rooms and lab look lists, and the PNG names and hashes. Each side saves the manifest the cold browser loaded. Hashes identify delivered content. The server or deployment receipt provides its source commit.

## Which frames can be compared

Changing a look can move the camera after a room settles. Each still records the eye, yaw, pitch, orbit radius, projection, field of view, minute and page theme at capture. The command checks each view against its preset, including any look available on only one side. It requires exactly one frame per view and look, and at least one shared look. For the shared pictures, eyes must agree within 12 cm, yaw and pitch within 0.01 radians, radius within 3 cm and field of view within 0.15 degrees. A complete turn counts as the same heading. The projection must match.

Keep older reports as historical evidence. To compare an older build whose report predates the per-frame orbit, capture it again. A room's initial camera alone cannot establish which way the visitor was looking after a style change.

## Independent review before keeping a graphics change

For a change to a scene or its controls, give the same baseline, candidate, route, input sequence and target device to three separate reviewers. Ask for independent findings before sharing the others’ conclusions. For a small change, reuse the relevant captures and traces. Each reviewer should identify one way the change could fail and a check that would reveal it.

- **Visual review.** Follow the action at actual size. Check silhouette, light, occlusion and reading order across the transition. Name the first frame or width where the action gets hard to follow.
- **Visitor review.** Reach the same destination by pointer, keyboard and touch. Check the return trip, focus position and the controls a newcomer would use. Include the smallest supported layout.
- **Rendering review.** Check the work the renderer did, the quality settings and the conditions behind the numbers. Compare like-for-like frames. Separate an idle timing run from a screenshot run.

Record the three findings, the check that decided each and the change kept or rejected in the design journal. A missing device or an inconclusive measurement stays visible in the result. The [Rooms review](../artwork/concepts/looks/2026-12-25-rooms-contrast/README.md) shows how one panel led to an input correction and a wider set of samples.

## What the command measures

- **Ready and bytes.** A cold browser context enters 3D using the homepage button and records click to the first composed ready frame. The `?cinematic=live` test switch keeps the normal loading sketch visible in automation. The ledger counts one copy of each successful scene response initiated by that point at that side's origin and base path. Sizes are the exact served bodies normalized to gzip level 6, without the source compiler credit. The 4 MiB reference is the same as the first-scene gate. This observed cohort does not cover the static gate's worst-case avatar, bedding and detail combinations. Aborted requests are listed separately.
- **Moving frame and draws.** A second context in the same browser opens the embedded scene lab with reduced motion. Rooms → House film stages the grouped coastal models. Return restores the room and keeps both coast roots visible. The tool records this setup separately, restores motion, and opens full screen before sampling. The governor's fixed mode, the Standard tier and a native 2560 × 1440 canvas hold resolution equal. Two six-second samples use the existing view sampler to measure the median and p95 frame intervals and mean GL draws across passes. The views are the Realistic noon coast and the Realistic night lounge. Submission and available GPU timings are also retained.
- **Stills.** The same lab context reduces motion and draws noon coast, dusk section, and night lounge once per available look. Both builds use the same camera vectors and November 20 light at 12:00, 16:46, and 21:00 Pacific. The lab uses clear weather. The page palette moves with the scene clock, so Graphite uses chalk at night. The picture omits the controls and uses the visible canvas after any dissolve. Each captured canvas must be nonblank and at native resolution. For shared looks, compare the paired figures at the same camera and projection. Each build keeps its own published and lab lists, including any choices with no peer.

The views use native Chromium on this computer. The comparison uses a fixed routine date, a shared random seed, and the existing Lizard avatar fixture. The browser runs each served routine with the same avatar selection conditioning. Hashes and bytes always use the original served response. Start with the renderer idle. Compare cold timing causally only when the servers share their delivery conditions. Public Pages and local Docker can usefully compare exact delivered bytes and matched native renders, but their cold ready times include different network paths. Each revision gets two six-second samples and three pictures per look. The seven public looks and three additional lab studies produce 30 pictures per revision. The tool bounds each revision to six minutes and any individual normal 3D startup to two minutes.

The `images` rows in the report compare the uncompressed RGB values of each pair after checking both screenshot hashes. `meanAbsoluteRgb` is the mean absolute channel difference on a scale of 0 to 255. `pixelsAbove16` counts pixels where any channel differs by more than 16. These measurements help select frames to inspect. A ripple or a hand in motion can change many pixels.

A stale manifest, missing scene asset, software renderer, downscaled buffer, incomplete capture or unmatched camera fails the command. A partial report identifies the failing phase and missing frames. An unavailable view leaves the remaining independent views eligible for capture. Keep the two served builds fixed during capture.

```powershell
node --test test/coastal-comparison.test.mjs
```

## December 27, 2026

**December 30 correction.** Keep the lounge rows below for the record only. The sampler counted 177 and 176 frames but timed 181 and 182 submissions. Both coast counts agreed. The [new frame check](../artwork/concepts/coastal-home/2026-12-30-frame-window/README.md) rejects those two lounge timings. The file sizes and still comparisons are independent of this measurement.

One report from the [window-frame trial](../artwork/concepts/looks/2026-12-27-plates/README.md#thirty-pairs-of-pictures) covers loading, the moving camera and the stills. Both builds served the same manifest. Their module digests start with `8a4b7047aed9` and `090bd86b9997`. I checked the dimensions and SHA-256 digest of each of the 60 saved PNGs against the report. Ten looks each have the coast at noon, the cutaway at dusk and the lounge at night, all at 2560 × 1440.

| From the December 27 report                         |        Main |   Candidate |
| --------------------------------------------------- | ----------: | ----------: |
| First scene, gzip level 6, bytes                    |   3,830,708 |   3,831,091 |
| Click to ready, ms                                  |    18,756.8 |    18,212.1 |
| Coast, median / 95th percentile frame interval, ms  | 66.6 / 66.8 | 50.0 / 66.7 |
| Coast, mean draws per frame                         |     3,813.5 |     3,813.0 |
| Lounge, median / 95th percentile frame interval, ms | 33.3 / 50.0 | 33.3 / 50.0 |
| Lounge, mean draws per frame                        |     1,157.1 |     1,163.1 |

The coast samples cover 110 and 116 frames. The lounge samples cover 177 and 176. A single pair of cold starts cannot establish a speed gain. The pictures still need a human judgment. The full report is on the Windows PC under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-plates/comparison/comparison.json`.

## December 25, 2026

The [three-camera study](../artwork/concepts/coastal-home/2026-12-25-views/README.md) repeats the comparison on an RTX 3080 Ti. It covers the seven public looks, plus Cartoon, Woodblock and the Watercolour study. The page clock matters. With a noon page, a night scene in Graphite still sits on white paper. The comparison now chooses the page palette as well as the sun position.

The canvas has to show more than a single wash. At 2560 × 1440 the probe samples 1,620 positions, spaced 48 pixels apart. A single colour covering more than 98% fails. For Silkscreen, at least three colours must each occupy 2% of the samples. Other looks need eight distinct colours. Without this distinction the full print failed when the controls were hidden, since the paper and all five inks give it just six.

## November 21, 2026 · Native 2K checkpoint

Main was `409ffeb6cb64e21029c1db82f8667a3a54bcfc35`. The candidate was `761c8a7a82f8424f7d38165581092ceae5f0e0e4`. Both were immutable production builds served on separate loopback origins with the same `/al-folio/` base path. The runner verified the original compiled modules against both build receipts, and both signatures restored their corresponding static-light cache.

The host was an Intel Core Ultra 7 155H with Intel Arc graphics (`0x00007D55`), using Arc driver `32.0.101.8132`, ANGLE Direct3D 11, and Chromium `145.0.7632.6` on Windows 11 build 26300. The scene used Standard quality at DPR 1 with a verified 2560 × 1440 drawing buffer for capture and timing.

| Measurement                                       |             Main |        Candidate |
| ------------------------------------------------- | ---------------: | ---------------: |
| Cold 3D click → composed Ready                    |         23.161 s |         25.977 s |
| Cold first-scene gzip-6 bytes, 218 responses each |        4,050,273 |        4,050,373 |
| Separate embedded Film click → Return             |          3.929 s |          4.958 s |
| Noon coast frame p50 / p95                        | 233.3 / 583.4 ms | 249.9 / 633.3 ms |
| Noon coast mean GL draws per frame                |          3,962.9 |          3,967.5 |
| Night lounge frame p50 / p95                      | 250.0 / 500.0 ms | 249.9 / 416.6 ms |
| Night lounge mean GL draws per frame              |          1,184.5 |          1,186.8 |

Cold Ready includes the normal loading drawing and ends on the first composed frame. The observed byte delta was +100 B. An earlier cold pair with the same bodies reached Ready in 24.748 s and 22.496 s, reversing the ordering. The reversal shows that a single run can change the ordering. The moving samples began after the separate 793 × 480 reduced-motion Film stage, both visible roots survived Return, and normal motion resumed. The requested six-second windows spanned 8.09–9.20 seconds in the recorded browser clock. The values are paired observations of these states.

Both builds exposed Realistic, Painted, Watercolour, Woodblock, and Cartoon. All 30 native PNGs matched their recorded hashes and passed the fixed camera checks for noon coast, dusk section, and night lounge, with zero reported browser errors.

A separate direct moving 2K outside selection from Study attached both coastal GLBs on both builds. Each parsed within 2.3–3.7 seconds of its request, and both roots remained hidden through 90 seconds. In the controller, `loadFlora()` and `loadHinterland()` each call `revealCoast()`, which awaits the shared program warmup queue before making its root visible. Film groups both first attachments in one reveal. The measurements locate the delay between attachment and reveal. The separate costs of the queue, moving frames and buffer size remain unresolved because the staged run changes all three. [Outside and Film reveal](https://github.com/DylanTao/dylantao.github.io/blob/409ffeb6cb64e21029c1db82f8667a3a54bcfc35/assets/js/home-scene/controller.mjs#L1306-L1359)

To replay these revisions, build both source SHAs in production mode with the `/al-folio` base path and serve each build below that path. Use the exact served manifest pins from this checkpoint.

```powershell
node bin/compare_coastal_revisions.cjs `
  --main-url http://127.0.0.1:4191/al-folio/ `
  --candidate-url http://127.0.0.1:4192/al-folio/ `
  --main-manifest-sha256 8d73f791e0f7ced08c38d51cb5e5d68bc99e82e04b58606695525f7c7cc02684 `
  --candidate-manifest-sha256 66e92ca823bf22da28920f1c733ddd967b8b46c172eb544d791e50e94a3cbf84 `
  --out .jekyll-cache/visual-qa/coastal-comparison-nov21
```

## What delayed the trees

A visitor selected **Step outside** from the Study at noon on the Intel Arc laptop. The visible frame was fixed at 2560 × 1440 with the same camera and avatar. The old scene parsed both coastal models within four seconds of requesting them, then kept them hidden while it prepared their drawing programs. Submitting the two groups together saved work. In a moving scene it still left the hill bare past 90 seconds.

| Ordinary exterior, native 2K                                            |    Both models visible |
| ----------------------------------------------------------------------- | ---------------------: |
| Earlier code, ambient motion on                                         | Still hidden at 90.5 s |
| One joint preparation, ambient motion on                                | Still hidden at 90.9 s |
| Earlier code, reduced motion                                            |                 8.94 s |
| One joint preparation, reduced motion                                   |                 6.41 s |
| One joint preparation with a short pause between settled exterior draws |                 27.0 s |

During that last measurement the visitor’s right-arrow turn appeared within a 0.26-second sample while the trees were still arriving. A separate on-foot visit advanced 1.23 m under the W key and revealed the planted headland in 25.51 seconds. Fourteen more frames followed at the ordinary cadence. The first transition to this large outside view could still occupy the browser for 7.7 seconds. These observations use the frozen November 20 deployment’s models and a single changed controller. [Earlier and revised views from the water](../artwork/concepts/coastal-home/2026-11-20/stepping-outside.webp)

The controller leaves a 120 ms interval between settled outdoor frames while the driver prepares newly attached coastal models. Camera transitions, orbit input and active walking keep requesting their own frames. Reduced motion retains its normal rest behavior. The film still holds the last completed entrance picture. A test that canceled a pending film, then interrupted a plant download, retained the headland. A later Step outside retried the planting and recovered it. Run `node --test test/coastal-stream-reveal.test.mjs` for overlapping requests, optional assets, retries and disposal.

## Which water reaches the coastal view

The infinity pool makes the blue opening beneath the house. From the default 48 m offshore eye on a clear afternoon, the glass coffee hopper also catches light through the facade. The upper bath water falls entirely behind its screen. [The same view and three close crops](../artwork/concepts/coastal-home/2026-11-20/which-water-reaches-the-coast.webp)

The renderer submitted 14 surfaces that transmit light. For each one, the browser captured the original view, hid the surface for one frame, then restored it. All three frames used the same Realistic camera, 1:20 p.m. light, animation time, reflections and two-sample antialiasing at 2560 × 1440 on Intel Arc. Every restoration matched the original across all 3,686,400 pixels.

| Surface                                                    | Pixels changed when hidden |
| ---------------------------------------------------------- | -------------------------: |
| Infinity pool                                              |                     33,763 |
| Spring bath in the workout garden                          |                      1,436 |
| Distant koi pond                                           |                      1,204 |
| Falling sheet of water in the workout garden               |                        279 |
| Collecting water below the falling sheet                   |                        254 |
| Coffee hopper glass                                        |                         81 |
| Distant creek                                              |                         35 |
| Distant spring, arrival rill, arrival spill and upper bath |                     0 each |
| Speakeasy glassware, olive bottles and amber bottles       |                     0 each |

Together the seven visible surfaces changed 36,962 distinct pixels, about 1% of the picture. A separate depth pass picked out the same area. The falling sheet crosses the water it lands in, and the creek crosses the pond in this view, so adding their individual counts would count some pixels twice. [Two offshore timings on the RTX PC](../artwork/concepts/looks/2026-12-27-plates/README.md#looking-through-glass) put the median cost of that extra pass at about 19 ms. Walking from the water to the rooms changes which surfaces reach the eye.
