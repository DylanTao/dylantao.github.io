# The first drop

December 25, 2026 on `work/first-drop-1225`, from `14c93de86`.

The [long pours](../2026-12-25-coffee-light/README.md) averaged under two milliseconds of CPU time per frame, yet their first wet frames took 47 to 52 ms. On landing, the solver laid out an empty desk, then immediately laid it out again with the slips, turntable and record sleeve. The first texture pass blurred every cell, even though the first drop covered only a small patch.

![A short keyboard pour during the desktop check](afterB-pour.png)

The grid now starts with the measured desk. Each slip's turn and centre are calculated once. A cell too far from a wall for the wall to affect it can skip the distance calculation. The first moving drop writes its footprint and a four-cell margin into a clear texture. A still picture can already hold a dry stain, so it retains the full pass.

## A short desktop check

[First](first.cjs) uses the Chromium setup from the earlier study, including the Windows D3D11 launch option, a 1440 by 1000 CSS pixel viewport and a device scale of two. The table shows the first flowing frame of four separate runs, in order. Grid setup is part of physics. Preparing the texture on the CPU is part of submission. Neither measures time on the GPU.

| Run                                | Physics (ms) | Grid setup (ms) | Submission (ms) | Texture preparation (ms) | Total CPU (ms) |
| ---------------------------------- | -----------: | --------------: | --------------: | -----------------------: | -------------: |
| [Original A](beforeA.csv)          |         83.6 |            54.6 |            25.8 |                      8.7 |          109.4 |
| [Layout and texture A](afterA.csv) |         30.5 |            24.0 |            14.6 |                      0.7 |           45.1 |
| [Layout and texture B](afterB.csv) |         24.0 |            19.7 |            11.3 |                      0.6 |           35.3 |
| [Original B](beforeB.csv)          |         32.2 |            28.2 |            12.9 |                      2.8 |           45.1 |

The first original run was unusually slow. The other original run and the two revised runs are closer. Two runs per version give little basis for a speed ratio. Even the fastest first frame exceeded 16.7 ms, and the laptop remains unmeasured. In each CSV the setup value is recorded once and repeated on later rows. Only the first row is used here.

## Keeping the same spill

After the Chrome check, I moved the repeated horizontal interpolation calculations for the five seeded noise maps out of the row loop. The weights retain double precision. In [25 alternating Node comparisons](replay.txt) of all five maps at 161 by 125 cells, median generation time fell from 3.12 to 1.85 ms. This measures the maps alone. The change is absent from the browser table above.

[Compare](compare.mjs) checks the final version against the baseline in Node. The five maps matched on six grid sizes. Across 4,743 updates, the solver's liquid, damp, paper, stain and ring arrays and the full RGBA bytes prepared for the GPU matched exactly. So did the bounds, state, bead and drop events, and final totals. The cases cover a morning pour on wood, paper and walls, a coarse grid, scattered splashes with a desk change and a fully dried still picture.

## Where the button goes

The rectangle in the first picture reached across the player. The mug had risen, but its button still reached down to the stain. I used the same camera as the cup to project its barrel, fin and curved handle. The button stays put during a slight hover and follows the ceramic during pickup. A keyboard visitor can still see the focus outline while the record controls stay clear.

![The focus outline follows the lifted mug and leaves the record controls above it](held.png)

Four more [first-frame samples](landing.csv) include the faster noise calculation. Before the change the first wet frame took 37.7 and 39.3 ms of CPU time. With the full change it took 26.2 and 33.6 ms. A production build was running on the same desktop. Both revised samples still exceeded a 16.7 ms frame. The interaction check and picture came afterwards. Original captures are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-first-step/mug/`.

## Repeating the check

Run `node artwork/concepts/looks/2026-12-25-first-drop/compare.mjs` from the repository root. With the local Docker site at port 8080, run `node artwork/concepts/looks/2026-12-25-first-drop/first.cjs beforeA` for the baseline or choose a label starting with `after` for the current working files. Use the `OUT` environment variable for a separate capture folder. The original four screenshots and timing traces are archived at `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-first-step/first-drop/`.
