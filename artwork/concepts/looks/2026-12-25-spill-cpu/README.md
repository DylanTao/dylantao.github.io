# The edge of the spill

December 25, 2026 on `work/roadmap-1225`. The baseline is `70b197adc`.

When a pool spreads, most of the liquid is already well inside the rectangle that the next step must visit. Those cells cannot enlarge it. The simulation now updates the rectangle near the boundary, allowing one more cell for moisture moving to adjacent paper. When the rectangle shrinks, finding a wet cell establishes that row. The scan can then jump to the rightmost extent already found before checking for cells farther out. The flow, wicking and evaporation equations and their time steps stay the same.

## Replay

Run `node artwork/concepts/looks/2026-12-25-spill-cpu/replay.mjs` from the repository root with the baseline available in Git. The script compares the working file with the baseline in the same Node process. It first replays a morning pour for 34 seconds at 60 Hz on bare wood and on a rotated paper slip. It then times eight simulated seconds per run, alternating which implementation goes first. Setup and verification are outside those timers.

Median elapsed milliseconds for twelve runs of each version on Windows with Node 24.13.0 follow. These measurements cover the spill simulation alone. Browser drawing and page frame rate were outside this test.

| Run                         | Surface | Before |  After | Time saved |
| --------------------------- | ------- | -----: | -----: | ---------: |
| [First](replay.json)        | Wood    | 155.00 | 142.66 |       8.0% |
| First                       | Paper   | 163.61 | 149.40 |       8.7% |
| [Repeat](confirmation.json) | Wood    | 178.37 | 153.35 |      14.0% |
| Repeat                      | Paper   | 168.75 | 153.29 |       9.2% |

In both pours all 2,041 updates matched byte for byte in liquid height, moisture, stain, ring and paper. The bounds, mode, hanging beads, fading, drop events and final totals also matched exactly. Each pour released 14 main drops. The repeat added 1,365 updates with separated splashes, irregular time steps, a mug stamp and moving paper, continuing until the desk slept. These matched too.

The comparison checks for change. In the scattered case both versions reported 8,558.77 cubic pixels evaporated from 8,550 poured. That small pre-existing mass discrepancy remains.

Short experiments with sign clamping and a separate rectangle for paper gave inconsistent results. The retained change only skips work whose result the current bounds already imply.

## After the replay

The [separate fix for the receding edge](../2026-12-25-coffee-light/README.md) in `c8f140ba2` changes the simulation. To reproduce the exact comparison above, use `aca595934`. The archived controls stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-coffee-light/roadmap-1225/visual-qa/`.
