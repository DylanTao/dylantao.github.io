# One update per frame

On December 26 I picked up the mug with Enter and watched the desk remeasure the record sleeve. The new measurement asked for a frame while the mug was already drawing one. Both callbacks kept scheduling their own successors. A second pass through the same timestamp could cost real work even when no simulated time had passed.

The Playwright test moves the sleeve just before pickup. Ten browser frames originally ran 19 updates. Four more frames after Pause ran another eight. The corrected mug keeps one pending callback and cancels it on Pause. The test now sees ten updates followed by zero. A separate three-frame check caught the reduced-motion fade continuing during Pause. On resume the mug goes back on its ring.

## The first drop

The first wet frame used to calculate resistance and collision for the entire desk. Now the solver prepares only newly reached strips plus the neighbours needed by the flow. A row through a rectangular paper slip is one interval. Filling between its ends keeps the complete paper mask available even before a drop lands. Only wet paper needs fibre samples. A trial that checked the cache on every flowing face slowed the eight-second replay by 16–21 percent and was set aside.

| Four pairs of desktop visits             |         Before |          After |
| ---------------------------------------- | -------------: | -------------: |
| Slowest mug update before contact        |   12.2–15.9 ms |     2.0–2.2 ms |
| First wet frame                          |   22.8–25.4 ms |   13.4–14.9 ms |
| Mean over the next 95 wet frames         | 1.706–1.964 ms | 1.297–1.389 ms |
| 95th percentile in those frames          |     3.0–3.6 ms |     2.3–2.7 ms |
| Extra calls at an already used timestamp |            113 |              0 |

[All eight visits](visits.csv) used fresh Chromium processes, Direct3D 11 on a desktop RTX 3080 Ti, 1440 × 1000 CSS pixels at scale 2. These are CPU intervals from the start of the mug update through draw submission. I added calls sharing one animation timestamp. The figures exclude asynchronous GPU execution and the rest of the page. Reading the desk before changing the button’s pressed state also removed a forced style calculation during pickup. The two-millisecond goal still needs work at contact and a check on a physical laptop.

The [texture comparison](../2026-12-25-first-drop/compare.mjs) matched every upload byte, liquid, moisture, stain and ring across 4,743 fixed updates, including still mode. The longer replay included a stamp, overlapping slips, a change of paper and 1,365 irregular updates. The eight-second simulation alone changed from 103.37 to 101.94 ms on bare wood and from 105.81 to 107.02 ms on paper, medians of 12 runs per version. I would treat those as a tie.

## At phone width

![The lifted mug beside the two readable paper labels on a phone](phone.png)

The lifted mug covered the last word of the top slip. The open desk now reserves both ends and keeps each arrow together when a line wraps. The portrait keeps its ordinary layout.

## Repeat

Use the local Docker preview on port 8080. Run the [browser probe](frames.cjs) from the repository root with Node. Use labels `before1 after1 after2 before2 before3 after3 after4 before4`, one at a time. Before reads the three desk modules from `f6c245f56` and after uses the working files. The visits preceded the additional pause and phone fixes. The browser tests use the built site. The raw timings, rejected trials and captures are kept in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-first-pour/`.

## What stays on the paper

![From left, the old spill, coffee through which the card edge shows, matcha, and mango](spill.webp)

The first pool had a hard cutoff. Above 2.1 desk pixels of depth, the paper vanished completely. Taking the deepest nearby sample made most of the pool cross that cutoff together. I kept the two layers that sit on the page. One lets the actual letters and card edge show through a depth-dependent filter. The second adds the colour of suspended milk or fruit and the reflection of the window or lamp. The attenuation follows the shape of [Beer’s law](https://pbr-book.org/4ed/Volume_Scattering/Transmittance). The browser blends these layers in display space. The colours are tuned by eye.

![Black coffee, strawberry boba, vanilla chai, iced Americano, caffè latte, mango agar boba, matcha latte](drinks.webp)

The shark has a rounder snout, twin nostrils, a softer blue flank and the mouth under the base. I looked at [Omomo’s Uji green milk tea](https://www.omomoteashoppe.com/menu/uji-green-milk-tea/) and [3CAT’s menu](https://www.3catea.com/menu) while choosing the range of drinks. An order changes the liquid and resets the cup and paper together. The straw follows the mug. The ice and pearls float on the surface in the cup. They do not yet tumble out of the rim.

## From the lip to the last bead

![The narrow stream, its point of contact and a fading reflection in coffee, mango and matcha](impact.webp)

The falling particles carry a share of the mug’s volume and their momentum. They feed a shallow-water grid. Deeper liquid travels more freely. Paper takes up liquid until the fibres are full. The varnished gap sits a fraction lower and holds a deeper glossy film. A small wave at the point of impact bends reflected light while drops land. It adds no water.

The recipe ratios are illustrative. The direction of the viscosity effect on wicking comes from [Flow of liquids through paper](https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/flow-of-liquids-through-paper/466EBBBDF89B34485E9535B50CCB8AE0). The desktop solver uses 56,000 cubic screen pixels for a full cup, scaling with the cube of its drawn radius. Its gravity and evaporation are deliberately paced for a short visit. These are comparisons within the scene.

| Animated visit at 1440 px | First contact | Cup empty | Wet area after about 2.36 s |
| ------------------------- | ------------: | --------: | --------------------------: |
| Black coffee              |        332 ms |   1019 ms |                  13,743 px² |
| Mango                     |        284 ms |   1083 ms |                  12,588 px² |
| Matcha                    |        332 ms |   1228 ms |                  12,291 px² |

The [motion replay](flow.cjs) records one visit per drink at each width. Run `node artwork/concepts/looks/2026-12-26-first-pour/flow.cjs` at the root with Docker serving the site. Start times include the lift and a browser frame. The measurements preceded the change to the colour of the stream and the small reflected ripples above. At both 1440 and 390 px the final difference between poured volume and liquid, absorbed water, evaporation and runoff was below a millionth of the full mug.

On a narrow phone the old landing missed the desk by six pixels. Moving the ring and mug together brought it back. A separate test caught the record sleeve being measured again and discarding the drops hanging from the desk. Those drops now keep their age and volume. The regression tests also compare the same fixed tilt at 30, 60 and 120 updates per second, bound the water held by the paper and check the liquid between two cards. The original speed measurements above describe the earlier performance pass. The laptop budget and a comparison with a real pour remain open.

## The same spill in seven looks

![In each row, cel, field notes, brushwork, graphite, photoreal, silkscreen and thermal. Evening above daylight.](inks.webp)

The line follows the wet front. Fibre marks follow damp paper. The graphite and print patterns stay attached to the desk. Thermal uses depth and retained moisture as a visual cue, without estimating temperature. Switching looks in a paused frame leaves the measured quantities unchanged. The prints share a physical surface so changing style cannot spill the drink twice.
