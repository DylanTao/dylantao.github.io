# Which strokes reach the picture?

December 27, 2026 · W2 · Brushwork on Intel

![The study, the whole house and the lounge](rooms.webp)

The [wall comparison](../2026-12-27-paint-on-intel/README.md) put the print pass alone around 40 ms on this computer's Intel UHD 770. The brush shader reads the scene texture to check whether a surface is visible. For a mark behind the eye, outside the frame or too small to show, it already has enough information to stop. I tried moving that decision ahead of the texture read.

## Keep the existing order

The lounge decided it. In both runs the median fell by about half a millisecond. The 95th percentile rose by 4.71 and 5.06 ms. Even a perfect visual match would be a poor trade for a longer pause in a room people visit.

The table gives GPU milliseconds from current to trial. The first run starts in the study. The second reverses the room order and which material goes first. Each room also has a repeat control frame.

| Run | View                  |        Median | 95th percentile | Blocks faster out of 16 |
| --- | --------------------- | ------------: | --------------: | ----------------------: |
| 1   | Study                 | 41.88 → 40.61 |   49.68 → 42.62 |                      10 |
| 1   | Whole home            | 41.00 → 40.66 |   43.62 → 43.37 |                      11 |
| 1   | Lounge                | 41.96 → 41.34 |   49.15 → 53.86 |                       8 |
| 1   | Turning in the lounge | 42.27 → 42.14 |   45.66 → 46.68 |                       8 |
| 2   | Lounge                | 41.39 → 40.89 |   45.50 → 50.56 |                       8 |
| 2   | Turning in the lounge | 41.25 → 39.98 |   48.63 → 44.72 |                      10 |
| 2   | Whole home            | 43.90 → 44.10 |   48.51 → 51.23 |                       8 |
| 2   | Study                 | 42.94 → 41.33 |   47.29 → 45.21 |                       8 |

In all six static comparisons, the trial and the repeated control matched the first control at every RGB pixel. The moving camera follows the same 0.08 radian path as the wall comparison. It measures the cost of a turn without assuming successive frames look the same.

## Record

The [experimental change](reject.patch) lives here. Revisit if the stroke batches change or a GPU trace shows waiting on that texture read. The timing covers the print pass. Work on arrival delays and full frame time remains open.

Starting from `d891b1b73`, the browser used ANGLE D3D11 on the Intel UHD 770, low detail, 1024 × 650, December 10 at 14:15 in La Jolla. The paired material comparison switched the ordinary marks. Leaves used the same treatment in both arms. Sixteen warmup readings precede 16 blocks of four GPU queries in each view, alternating a pair and its reversal. A block counts as faster if the average of its two trial readings is below the average of its two controls. A single 95th percentile is the 31st of 32 sorted values. These runs describe this machine and driver.

[All 512 timed observations](samples.csv) and [the comparison script](compare.py) accompany the frames. The Windows archive at `tools/out/2026-12-27-cancel-hidden-dabs/` holds both harnesses and the uncompressed originals. From that archive folder run `python compare.py samples.csv low1 low0` to check the sample counts, camera movement and pixels.
