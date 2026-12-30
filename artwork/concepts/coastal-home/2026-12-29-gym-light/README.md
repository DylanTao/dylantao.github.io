# Above the bench

December 29, PC. Look up from the bench. Four wires stopped between 304 and 742 mm below the ceiling. I extended the ends to the stone and added a brass sleeve and a small plate at each attachment. The light bars stayed put. The fittings share the equipment mesh, so they add no draw calls. The equipment now has 12,004 detail triangles.

![Matched views of the cables before the change and with the upper fittings in place.](cables.webp)

## Where the ceiling can rise

The December roof drawing put five metres of glass straight across the gym. The actual opening follows a 6.22 m diagonal. The high roof study now follows the bronze arch through all 49 stations, with a 10 mm overlap between stone and bronze. It keeps the ceiling over the weights, lights and punching bag. Three upper panes fit beyond the edge of that ceiling. Stone returns close the wedges exposed by cutting the cliff.

![The existing shelf and the high roof seen from the lawn at four on June 21.](garden.webp)

At the bench the high opening increases the visible share of sky from 1.85% to 3.50%, weighted for light falling on a horizontal surface. The bench stays out of direct summer sun. At the bike the high opening introduces about 97 minutes of sun on a June afternoon. On December 21 it reduces the estimate from 188 to 99 minutes.

![The view from the bench with the shelf, high roof, and two extensions of 1.5 and 3 metres.](overhang.webp)

## How much of the lawn

A single standing sample near the wall went from 60 to 477 minutes of direct sun on June 21. Moving across the lawn tells a different story. Across twenty seated positions the average went from 324 to 436 minutes. Extending the roof by three metres brought the average down to 368.5 minutes.

![A side canopy shades the bike while leaving an open view of the sea.](shade.webp)

The rays that reach the bike come past the water wall in the late afternoon. A small canopy there reduces the bike estimate to 20 minutes, but leaves the lawn at 430 minutes on average. Keep the existing low shelf for now. The roof options are drawings. Only the cable repair is in the running scene. See [sheets 6 and 7](../../../../assets/pdf/coastal-gym-review.pdf#page=6).

## On the mat and on the way to the pool

The whole lawn average hides where someone sits. I sampled 27 points over the actual 0.67 × 1.82 m cork mat at a seated height of 1.10 m. It already gets about 470 of the 480 June minutes. Every raised option takes that to 480. The shade near the water wall misses the mat altogether.

The walk to the pool changes in the opposite direction. On the 12.43 m entrance route I checked 63 evenly spaced points at eye height. Average potential June sun along the route falls from 287 to 248 minutes under the high roof. That describes exposure at each spot over the afternoon, independent of how long it takes someone to walk there.

## Reproduction

[The readings](survey.csv) use 4,096 cosine-weighted rays per point and ten-minute samples of direct sun between noon and 8 pm, local time in La Jolla, on March 21, June 21 and December 21, 2026. Each standing sample averages nine points, 120 mm apart at 1.45 m. The lawn grid covers five by four positions at 1.10 m. The test treats glazing as clear, keeps the frames, omits loose gym equipment and counts clear sight lines to the sun. It estimates potential exposure. It cannot predict illuminance, heat or structural capacity.

Run from the repository root. [The browser cameras](fixtures.cjs) use the site on port 8080. For the earlier view, use the site at `311c5a3519`. [The daylight study](daylight.py) uses Blender 4.5 and temporary geometry. It leaves the original house file untouched.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-gym-light"
node "$study/fixtures.cjs" fitted
node --test test/gym-equipment.test.mjs
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/daylight.py" -- .jekyll-cache/visual-qa/gym-light
```

Append `--measure` to skip rendering and repeat all 35 readings.

The [pool camera sweep](../2026-12-29-pool-camera/README.md) produced the same counts for all three main options with the new arch. The full comparisons and the rejected cuts are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-gym-light/` on the PC.
