# Where does the next step begin?

December 28, 2026 · [M3 and A11](../../../../docs/todo.md) · `work/stair-grain-1228`, from `1cc8688e8`

The [new angle at the entrance](../2026-12-28-gate-aim/README.md) showed me the stair. Beside the lit handrail the middle flight still looked like a ramp. The oak grain ran downhill.

![The same flight in four versions. The original is above left. Above right the grain crosses the flight. The lower views add a 21 mm strip at left and a softer 16 mm strip at right.](trial.webp)

I turned the grain across each 2.2 m board. It helped with the direction of the wood. I still lost the edges in the distance. A dark 21 mm grip strip marked every step rather sharply. I kept the softer 16 mm strip set 17 mm back from the edge. Both long landings stay clear. Up close you can see the oak between the grip and the edge. As the stairs recede, the line thins and fades with the area a pixel covers.

![Before and after from the middle landing at 2:45 pm, then before and after at 5:40 pm.](landing.webp)

## Looking down

I held the camera on the landing above the middle flight, facing down at 0.78 radians, and compared the old and new wood in the same room. These are Chromium views on the PC with the RTX 3080 Ti at 1280 × 800 and 390 × 844. The lab caption follows the resident at the desk.

On the wide view I measured the range of gray values around eight visible step edges. At 2:45 pm the median range rose from 5.8 to 24.4 points out of 255. At 5:40 pm it went from 12.2 to 23.9. The 21 mm trial reached 30.5 at 2:45 pm. It drew my eye away from the landing. For each row I averaged the twelve pixels from x = 574 to 585, took the range in an 18-row window at each edge and compared the medians. The sample measures local definition in these pictures. It says nothing about the slipperiness of a real stair.

## Walking through

![Four stops on the walk from the entrance through the arrival hall to the living floor.](walk.webp)

In the public view at 1440 × 1000 and 390 × 1000, the same four presses of W carried me through both doors to the living floor. The beam still crosses the upper view. These narrow captures use the desktop GPU.

![Thirteen narrow crops of the same part of the view as the camera moves forward in 4 cm increments.](flow.webp)

At 768 × 1024 I advanced 48 cm in twelve 4 cm moves. The lines passed down the screen in order. None dropped out between these samples. Each panel records one position. A continuous frame-rate measurement would need a separate test.

The [material](../../../../assets/js/home-scene/realism.mjs) uses one switch in the existing wood shader. The grain and its relief turn together. The [native test](../../../../test/arrival-treads.test.mjs) checks 48 edges against the delivered stair, including the two 1.4 m landings. The mesh, light bake and collision surfaces stay as they were. The strip takes no extra geometry, draw or texture. In the two 390 × 844 landing captures at 2:45 pm the renderer recorded 2,810 draws in each. Elsewhere the moving scene changed the counts.

The PC archive in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-stair-grain/` holds the full frames, trials, `contrast.py`, camera positions and public walking logs.
