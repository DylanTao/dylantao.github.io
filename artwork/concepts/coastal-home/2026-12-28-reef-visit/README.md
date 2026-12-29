# Light through the kelp

December 28, 2026 · Little La Jolla

I could follow the white lines of sunlight all the way across a rock and under the kelp. The leaves barely seemed to matter. In the right column the light thins out under a stand. From the side, a warm patch helps me see where the stone rises out of the sand.

![Three pairs of views, earlier on the left. A sand pocket, the water under the canopy and the rocks at the foot of the kelp.](light.webp)

I kept the middle version below. The brighter one on the right started to wash the green out of the water. The muted red on the stones takes its cue from the algae that Isaiah Freedman describes at the La Jolla kelp site in [his San Diego field study](https://escholarship.org/uc/item/9hd872dw). The shelves, plant positions and patches of colour here are my interpretation.

![The same turn at the edge of the kelp. Strong ripples on the left, softer light in the middle, the warmest sand on the right.](tone.webp)

## What moves

Each strip of a blade contributes its area as seen from above. Two layers hold the average cover near the tips and lower down. The shader looks through them along the same refracted ray that lights the seabed. The angle of the sun and the ripples move the shade. Individual leaves still sway independently of that average. This costs two texture reads on the bed. A clearer patch near the middle of the swim now has [silver fish](../2026-12-28-shelf-shoal/README.md).

## How long the water takes

The [walk from the lift](../2026-12-28-shore-passage/README.md) gives the reef a head start. Close to sea level the walk can prepare a little of the floor, the plants and the lighting on each existing frame. A changed survey discards unfinished work. Diving early finishes the remaining work immediately. The visitor never sees half a reef.

I first split up the work by row of sand and by plant. [The first measurements](first-slices.csv) still showed a median 16 ms for the largest step at full detail. The normals for a whole stand were arriving together. Repeating the calculation in smaller groups of triangles kept the resulting normals byte for byte identical to Three.js.

| Chromium on this PC | Earlier, immediate dive | Now, immediate dive | Approach calls | Largest step during approach | Total CPU with approach |
| ------------------- | ----------------------: | ------------------: | -------------: | ---------------------------: | ----------------------: |
| Full at 1440        |                   42 ms |               38 ms |             19 |                         2 ms |                   38 ms |
| Compact at 390      |                   12 ms |               11 ms |              6 |                         2 ms |                   11 ms |

[Seven measured runs per case](cost.csv), median values. After two warmups I alternated the order of the direct and staged builds around the earlier one, using the same captured coastal floor and the same fish paths. The approach calls ran in succession to isolate construction. The first submerged call after preparation took less than one tick of the browser clock. The 1.5 ms target is checked between groups. An expensive group or garbage collection can still exceed it.

The timer covers JavaScript on a desktop with an RTX 3080 Ti. It excludes downloads, shader compilation, GPU uploads and presentation. It cannot predict frame rate on a phone. The visible reef still takes six draws. Removing unused motion from the floor saved 212,288 bytes at full detail and 64,656 at compact. The new two-channel cover field takes 146,336 and 52,160 bytes respectively. The net saving in those arrays is 65,952 and 12,496 bytes. Replacing the bed also releases both schools’ instance buffers.

I checked the sand, the rocks, the middle shelf and the descent in six views at 1440, 1280, 768 and 390 pixels in Chromium with reduced motion. The comparisons use the October afternoon sun at 1 pm. The [tests](../../../../test/pacific-diving.test.mjs) also cover a dive during preparation, a changed survey, normals, clear borders around the kelp and resource disposal. The working renders, alternate shaders, scripts and timing trials are in the PC concept archive under `2026-12-28-reef-visit`.

## Two stops in seven looks

![The same kelp stand above and silver fish below, from left to right in Photoreal, Graphite noir, Brushwork, Field notes, Thermal print, Silkscreen and Cosmic cel.](looks.webp)

After splitting the geometry work, 23 of the 24 matched pictures were identical. In the remaining picture the blue channel of a single pixel differed by one. I then changed looks at 1280 × 800 and returned to Photoreal. All seven kept the six submerged draws. I can pick out the silver fish on the way to the deeper shelf in Photoreal. In Thermal print I lose them against the water. That view needs a separate study of how to convey depth while keeping the heat scale honest.
