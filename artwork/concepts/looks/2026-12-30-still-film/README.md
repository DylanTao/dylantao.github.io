# Still water between drops

A melting ice cube can leave a drop far from the rest of the drink. The solver steps through the rectangle between them. In the dispersed case, about two thirds of the cells in that rectangle had no flow across any of their four sides.

The transport pass now skips the arithmetic for those cells. It still keeps track of depth and limits the share of clear water. A cell with as much liquid leaving as entering takes the full path, since it can exchange coffee for meltwater.

## What changed on this PC

[Ten paired runs](paired.jsonl) per case in Node 24.13.0 alternated the order of the two solvers within each step. The middle column is the median change in total solver time within each pair. The last column counts pairs that ran faster.

| Case                        |   Time | Faster |
| --------------------------- | -----: | -----: |
| Wood                        |  −2.8% |   8/10 |
| Paper                       |  −3.2% |   7/10 |
| Melting ice                 |  −6.8% |   8/10 |
| Drops spread by ice and Duh | −13.4% |   9/10 |
| Coarser grid                |  −4.5% |   7/10 |
| Longer undisturbed spill    |  −3.2% |   9/10 |
| Reduced motion              |  −3.0% |   7/10 |

On wood the median saving was 0.008 ms per step. For dispersed drops it was 0.086 ms. The two millisecond drawing target still needs a laptop and a phone.

[The comparison](same.mjs) checked 52,134,944 cells per field over 12,072 updates and 207 drips. [Eighteen more cycles](wake.mjs) took the solver to sleep and back across 4,212 steps. All fields agreed exactly with the [solver at 02979fb181](baseline.mjs).

Run from this directory with the corresponding checkout. The timing run writes to the terminal.

```powershell
node same.mjs
node wake.mjs
python pairedStats.py paired.jsonl
$env:PAIRS=10
node paired.mjs
```
