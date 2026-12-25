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
