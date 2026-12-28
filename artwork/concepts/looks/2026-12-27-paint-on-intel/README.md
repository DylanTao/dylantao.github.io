# A painted window on integrated graphics

December 27, 2026 · Brushwork · L5

![The edge behind the hearth in the reference, original paint and current paint](hearth.webp)

Follow the line between the sunlight and the shade. In the middle view some of the long strokes carry yellow right across the room. The [change to Brushwork](../2026-12-27-window-shadow/README.md) lets the darker paint under them come through. Does the extra texture read make the house slower on the smaller GPU?

## The wall

These three crops use the low setting on the Intel UHD 770. The first is Photoreal from the same seat. Across 110 horizontal scan lines the median distance from the reference edge fell from 14 pixels to 1. The 90th percentile fell from 43.1 pixels to 3.1. On high the median went from 6 pixels to 1 and the 90th percentile from 15.1 to 3. The shelf, foliage and lower edge of the hearth got a separate visual check.

## What the GPU did

Each number below times the print pass in milliseconds. In each pair the first number is the earlier shader and the second is the current shader. Each arm has 32 readings after warmup.

| Detail | View                  |        Median | 95th percentile | Median change within four frames |
| ------ | --------------------- | ------------: | --------------: | -------------------------------: |
| Low    | Lounge                | 40.65 → 39.98 |   51.95 → 42.22 |                            +0.50 |
| Low    | Turning in the lounge | 40.92 → 40.05 |   43.00 → 44.59 |                            +0.22 |
| Low    | Whole home            | 41.53 → 41.14 |   52.33 → 43.90 |                            +0.45 |
| Low    | Study                 | 42.30 → 41.17 |   46.37 → 42.92 |                            +0.03 |
| High   | Lounge                | 40.76 → 40.91 |   50.47 → 50.90 |                            +1.10 |
| High   | Turning in the lounge | 41.16 → 39.45 |   45.32 → 47.58 |                            -0.72 |
| High   | Whole home            | 40.55 → 39.56 |   42.09 → 42.52 |                            +0.34 |
| High   | Study                 | 41.68 → 40.28 |   43.97 → 41.79 |                            -1.34 |

The light stays on its side of the wall. The median in the moving view fell on both settings, while the 95th percentile rose by 1.59 ms on low and 2.26 ms on high. The slower frames deserve attention, especially in motion. Keep the clearer edge and include this turn in future speed comparisons.

![The whole house above and the study below, before on the left and after on the right](two.webp)

The print target was 1024 × 650 on both settings. That fits inside the low tier's pixel budget. It still takes about 40 ms just to draw this pass on this adapter. W2 stays open. Full frame cost, startup, context stability over a long walk and phones are separate questions.

## How to repeat it

Run from local `034ad205d` with this folder available and the site on port 8080. [compare.cjs](compare.cjs) requests the Intel adapter for that browser process and checks what WebGL actually got. Pass the two decimal words of the adapter LUID for the current Windows session. The experiment changes one material in the browser. The original shaders come from the parent of `ba6668602`. The leaves keep their own material.

The room, clock and geometry stay fixed. A four-frame block goes current, original, original, current. The camera turns over 0.08 radians for the moving view. Drop the first 16 samples in each view, keep all 64 that follow, and reject disjoint GPU queries, lost contexts and incomplete measurements. The last column takes the median of the 16 differences between the two averages within each block. ANGLE issued compiler warnings X4000 and X3595. They are recorded separately from exceptions and failed shader links.

```powershell
$j = "artwork/concepts/looks/2026-12-27-paint-on-intel"
$d = ".jekyll-cache/visual-qa/paint-on-intel"
node "$j/compare.cjs" "$d/low0" $env:VISUAL_ADAPTER_LUID low 0
node "$j/compare.cjs" "$d/high0" $env:VISUAL_ADAPTER_LUID high 0
python "$j/measure.py" "$d/samples.csv" "$d/low0" "$d/high0"
```

[The measurements](samples.csv) include the yaw and the draw order. The Windows archive at `tools/out/2026-12-27-paint-on-intel/` keeps the captures, logs and preliminary runs. The longer reverse run reported the compiler warnings as errors. It is excluded from the table.
