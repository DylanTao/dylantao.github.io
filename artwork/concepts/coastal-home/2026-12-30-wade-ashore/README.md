# The last few metres

A swimmer coming back to the beach could reach water too shallow for a dive while still in dive mode. Even after a deliberate return to the surface, the feet could run into the side of the beach mesh from below. The fix allows the floating feet to rise with the bed and returns control to wading once the swimmer is clear in very shallow water. Grounded walking still uses the terrain.

![Dive, walk out, dive again, tap Surface and walk out](return.jpg)

Both trips reached dry ground in the running scene using Chromium touch emulation at 390 × 884. The first turned back underwater. The other tapped Surface before heading in. The button returned to Jump each time. Only the starting point was set in the scene lab. The test moved the thumb stick and tapped the visible controls. The lab keeps the character’s activity caption.

[Twenty fixed-tide runs](return.csv) use the shore geometry at x = −6 m and a constant sea level. Before the change none of the returns reached dry ground in 17 seconds. All twenty now finish in 5.7–9.5 seconds. Each trial reached depth first. The sets cover 10, 15, 30, 60 and 120 Hz and both motion preferences.

Run `node --test test/walk-shore.test.mjs` for the short sloped-beach regression. Run `node artwork/concepts/coastal-home/2026-12-30-wade-ashore/shore-return.mjs` at 8213397ca0 and with the fix for the native geometry sweep. With the preview on port 8080, run `node artwork/concepts/coastal-home/2026-12-30-wade-ashore/beach.cjs` from the site root for the moving-water check. Physical phone testing remains open.

## Water in motion

The [longer sweep](shore-waves.mjs) runs the production surface sampler against a CPU reconstruction of the coastal bed. It exercises 54 moving sea states and 54 fixed snapshots at 10, 30 and 60 Hz with three wind settings, varying the starting phase and the way the swimmer resurfaces. All [108 trips](waves.csv) reached shore. In six cases water moved back over the feet after the first dry step. The controller stayed out of dive mode.

Run `node artwork/concepts/coastal-home/2026-12-30-wade-ashore/shore-waves.mjs` from the site root, adding `--quick` for twelve cases. The test follows a single route at x = −6 m. It cannot establish how every beach or phone behaves.

## Standing up as a wave retreats

A return could succeed and still jerk the camera upward. When the local water sample disappeared, the swimmer lost the whole tuck in one frame. Keeping the usual rise to standing cut the largest frame-to-frame eye movement at 60 Hz from 58.4 to 7.0 cm on the sampled route. Across all 108 trials the only measurement that changed was the largest camera step.

With `--drop-column`, the probe also removes one shallow water sample while the eyes are above water. All [nine interrupted trips](interruption.csv) still reach dry sand. In the largest 60 Hz case, the maximum single step dropped from 1.23 m to 8 cm. The normal 30 Hz and 10 Hz runs use the same time-based easing. These are differences between simulated frames, separate from the two browser captures.
