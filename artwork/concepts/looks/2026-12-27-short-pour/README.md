# What fits into a short fall?

December 27, 2026 · The desk · M2

The narrow test sometimes gave the first drop just four frames to fall. The desktop test gave it thirteen. [The existing warmup](../2026-12-27-berry-drop/README.md) can use spare frames after preparing the desk to run the three parts of the solver with zero time or volume. The short falls were over before it got there.

![Paired berry tea and matcha pours at the phone width](landing.webp)

I tried sharing the last three frames of desk preparation with those calls. Then I tried borrowing a frame only if the drop's height, speed, gravity and current frame interval predicted it would reach the surface too soon.

## Keep the current timing

The first idea helped short falls but cost time on desktop. The second got the fluid calculation itself done sooner in seven of eight narrow pairs. Only four of the eight landed faster overall. In the slowest iced coffee pair in that trial, the drawing part alone went from 10.9 to 21.3 ms. The experiment cannot say what caused that pause.

Each number is a median in milliseconds. Read from the existing schedule to its trial in the same set of runs. The last column uses the 95th percentile of the next 95 wet callbacks in each pour.

| Trial           | Width | Pairs | Peak before contact | First wet callback | Fluid step within it | Following p95 |
| --------------- | ----: | ----: | ------------------: | -----------------: | -------------------: | ------------: |
| Always borrow   |   390 |     8 |       24.95 → 21.10 |      24.55 → 22.25 |          6.65 → 3.45 | 17.55 → 14.95 |
| Always borrow   |  1440 |     4 |         5.00 → 6.20 |        3.15 → 4.00 |          0.70 → 0.80 |   2.60 → 3.10 |
| Predict contact |   390 |     8 |       27.20 → 24.60 |      25.70 → 26.20 |          7.05 → 4.55 | 16.50 → 14.05 |
| Predict contact |  1440 |     4 |         5.65 → 4.15 |        2.55 → 2.50 |          0.55 → 0.45 |   2.50 → 2.25 |

The two sets had different baseline costs. First contact at the smaller width varied enough that even the direction depends on the summary. With prediction, the median of the eight paired differences was −0.20 ms. The difference between the two medians was +0.50 ms. I kept both slow berry pours, including the 54.6 ms peak in the first trial. It occurred during allocation, before the scheduling change ran.

A repeated seeded replay covered 21,600 simulation steps for each schedule. The heights, paper, dampness, rings, stains, meltwater and escaped drops agreed exactly. In a separate 104 mm fall the predictive schedule left the calls at frames 7, 8 and 9 at 60 and 120 Hz. At 30 Hz it started at frame 3. An immediate landing skipped all three calls. All 19 spill tests passed for each trial. The frames above show timing variation in live pours. The numerical replay checks the physical state.

## Repeat the comparison

Chromium used the RTX 3080 Ti, device scale 2 and a height of 1000 CSS pixels. The 390 px run used fourfold CPU throttling. Desktop ran at native speed. Times cover JavaScript in the mug callback, including submission of the drawing work. The GPU finishes asynchronously. A real phone and laptop still need checking against the 2 ms target.

The [48 observations](measurements.csv) include the peak's offset from allocation, with zero marking the allocation callback. The control and trial ran in alternating order with fresh pages. In a scratch checkout at `034ad205d`, apply one of [always](always.patch) or [forecast](forecast.patch) at a time with `git apply --ignore-space-change`. Set `$j` to this directory and `$env:OUT` to a separate scratch directory for each schedule. The harness serves the control from Git and the trial from disk on the same local preview.

```powershell
foreach ($i in 0..11) {
  $order = if ($i % 2) { "new", "current" } else { "current", "new" }
  foreach ($side in $order) {
    node "$j/pour.cjs" "$side-$i"
    if ($LASTEXITCODE) { throw "$side-$i" }
  }
}
python "$j/measure.py"
```

The original runners, seeded replays, captures and timing traces are in the Windows archive under `tools/out/2026-12-27-short-pour/`. The next useful comparison is the first draw on a physical device with the solver timing held fixed.
