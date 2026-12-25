# The other side of a wave

The old boundary stopped the swimmer in shallow water. The eye could descend about 2.2 m. The frame that crossed the surface replaced the whole view. Now you can fold down in a metre of water, swim out past the old edge and look back up through the kelp.

![The same eye crossing one wave, from above to below](crossing.webp)

A horizontal look at eight offsets from 21 cm above to 21 cm below the displaced surface. The middle six show the rim. An analytic film meets the view on both sides of the crossing and leaves drops for 1.6 seconds on the way out. It costs one transparent draw during the crossing. It approximates the other half of the view, so there is no second camera tracing the sky and reef. The reef itself still uses six batches. The scene requests both modules only on reaching the water.

![Kelp at one, three and eight metres. The lower row shows 8.7 m, a wide upward view and dusk at eight metres.](depth.webp)

The third and sixth images are the same camera at 13:00 and 17:35 in the October study. The lighter opening is Snell’s window, with a darker band of reflected water. That study view widens the vertical angle to 112° to show the entire rim. The regular lens sees a smaller piece. The sky beyond the rim is an approximation. The offshore slope and kelp stands are authored scenery.

| Still |     Depth | Linear red / blue | Relative luminance |
| ----- | --------: | ----------------: | -----------------: |
| 08    |       1 m |            0.3189 |             0.0992 |
| 09    |       3 m |            0.0480 |             0.0568 |
| 10    |       8 m |            0.0021 |             0.0228 |
| 11    |     8.7 m |            0.0303 |             0.0265 |
| 14    | 8 m, dusk |            0.0035 |             0.0067 |

[The image reader](measure.cjs) decodes sRGB before averaging the central 90% of each axis. At dusk the 8 m view is 71% dimmer and slightly warmer. Kelp, sand and fish all affect the colour ratios. A separate uniform-water test isolates the depth response. A fixed-step test swims beyond the edge of the walk field, reaches eight metres, surfaces and returns. The requested depth is capped at nine metres and the available column can be shallower.

At 1440 × 900 on the Windows desktop, the five-second samples in the 8 m view gave median / p95 frame intervals of 16 / 19 ms (311 frames) and 64 / 80 ms with the CPU throttled fourfold (78 frames). Both measured after the reef appeared. Two early throttled attempts started while the room loaded. One had no reef yet and one lost the scene during a live rebuild. Neither measures an underwater interval. The harness now blocks LiveReload and applies CPU throttling just before the frame sample.

## Repeat the camera study

From the root against the Docker preview, set `$d = "artwork/concepts/coastal-home/2026-12-24-dive"` and `$out = ".jekyll-cache/visual-qa"`. The lab substitutes a measured camera pose, never the water, the geometry or a production control. The depth numbers are relative to the surface at that instant. Wave phase and fish positions vary.

```powershell
node bin/lab_scene.cjs "$out/dive" --base=http://127.0.0.1:8080/ --w=1440 --h=900 --clock=2026-10-23T13:00:00-07:00 --live --live-paths=assets/js/home-scene "--patch=$d/positions.json" "--actions=@$d/finaldepth.json"
node "$d/measure.cjs" "$out/dive"
node bin/lab_scene.cjs "$out/slow" --base=http://127.0.0.1:8080/ --w=1440 --h=900 --clock=2026-10-23T13:00:00-07:00 --live --live-paths=assets/js/home-scene "--patch=$d/positions.json" "--actions=@$d/slow.json" --throttle=4
node --test test/pacific-diving.test.mjs
```

The moving rim belongs to the realistic look. The swimmer’s own figure, underwater treatments for the drawn looks, and light transport through the surface remain open.

## Walking back onto dry land

![The deep-water prompt, a fish at the bottom of the dive, the surface offshore and the beach on the return](swim.webp)

[This trip](swim.json) uses the lab for one initial placement in the shallows at x = −6 and z = −16. From there the keys are the visitor’s own. W carries the walker out, C starts a dive and the downward gaze takes the swimmer deeper. The next C surfaces offshore. S backs onto the beach. There is no camera or water patch in this check.

On the second run the eye reached 8.89 m below the wave near z = −69, then rose to 42 cm above it before the return. At z = −9.61 both the wet and submerged flags were false. The first run stopped in the shallows after a shorter return. The time of the key presses is approximate because the step clock depends on frame pacing.

```powershell
node bin/lab_scene.cjs "$out/swim" --base=http://127.0.0.1:8080/ --w=1440 --h=900 --clock=2026-10-23T13:00:00-07:00 "--actions=@$d/swim.json"
```

## Light on the moving reef

![On the left, the original shallow fish and the school at eight metres. On the right, light crosses the fins and kelp. The smaller fish have forked tails.](reef.webp)

The moving lines on the sand used to stop at a fish's outline. Follow the new line from the orange fish’s back across the pectoral fin. The fish, blades and sand sample the same seven ripples as the sea surface. A ray bent at the mean water level points back toward the sun. A shared offset bends the grid of highlights below the waves. The shafts follow that ray too. This is a shading approximation. It does not trace light through the moving water or cast the fish’s shadow on the bottom.

The first trial was too bright and regular. The final pass reduces the contrast, especially at depth. Each fish now follows the tangent of its swimming path, including the drift of the school. A bend travels along the body toward the tail. The two schools still cost one draw each. The rounder garibaldi has 308 triangles and the smaller silver fish has 300.

| Five-second sample at eight metres                       | Frames | Median |   p95 | Worst | Median submission over the final 120 moving frames |
| -------------------------------------------------------- | -----: | -----: | ----: | ----: | -------------------------------------------------: |
| Before, 1440 × 900                                       |    313 |  16 ms | 18 ms | 19 ms |                                               4 ms |
| First lighting pass, 1440 × 900                          |    313 |  16 ms | 19 ms | 22 ms |                                               9 ms |
| Revised, 1440 × 900                                      |    311 |  16 ms | 18 ms | 28 ms |                                              10 ms |
| Final, per-fish timing, 1440 × 900                       |    313 |  16 ms | 19 ms | 23 ms |                                               7 ms |
| Revised, compact, 390 × 884, low, CPU throttled fourfold |    105 |  48 ms | 66 ms | 74 ms |                                              34 ms |

The median frame held here. Submission took longer, and the worst frame grew. These are single samples in Chromium on the RTX desktop. The narrow run forces the compact habitat (80 kelp and 18 fish). It has the same six habitat draws as the full reef (120 kelp and 31 fish). Test a physical phone before judging its cost there. The final 120 frames can include work before the timed interval.

[Camera](reef-camera.json) and [compact camera](reef-compact.json) set the reef clock to 3.6 s for the pictures. The [actions](reef-sample.json) release it before the timed swim. The wave and wind keep their own phase. The close view follows the first garibaldi. For the original on `c574efd2a`, use the same scripts from the new checkout. The pictures and compact run use the geometry at `e2b446339`. In `b21fc0986` each fish carries its phase as a fixed attribute. Changing draw order can no longer change a tail beat. The last desktop run checks that version.

```powershell
$d = "artwork/concepts/coastal-home/2026-12-24-dive"
$out = ".jekyll-cache/visual-qa"
node bin/lab_scene.cjs "$out/reef" --base=http://127.0.0.1:8080/ --w=1440 --h=900 --clock=2026-10-23T13:00:00-07:00 --live --live-paths=assets/js/home-scene "--patch=$d/reef-camera.json" "--actions=@$d/reef-sample.json"
node bin/lab_scene.cjs "$out/small" --base=http://127.0.0.1:8080/ --w=390 --h=884 --quality=low --throttle=4 --clock=2026-10-23T13:00:00-07:00 --live --live-paths=assets/js/home-scene "--patch=$d/reef-compact.json" "--actions=@$d/reef-sample.json"
```
