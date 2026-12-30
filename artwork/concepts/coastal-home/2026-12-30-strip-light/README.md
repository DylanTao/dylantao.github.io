# How much light reaches the shelf?

The first clue was two wood samples that disagreed between renderers. An [independent calculation](../2026-12-30-shelf-quadrature/README.md) found more trouble. At some points both renderers lost precision in the same direction. It mattered most when the two ends of the light lay almost opposite each other from the point of view of the wood.

The room now clips the strip to the part visible above the surface and integrates from its two ends. Where the two directions nearly cancel, the cross product gives the small term more accurately. The CPU and WebGL paths use the same expression. At contact the distance has a 1 mm floor. The closest samples in this shelf test were about 9 mm away. The contact guard has separate tests.

In [the two shader trials](../2026-12-30-shelf-cross/README.md), all 1,036 linear samples agreed within 1/1024 before averaging. All 259 pixels agreed exactly both with the shelf light on and with it off. These tests cover six draws on a strip of the shelf. The rest of the room still runs on WebGL.

![Three evening room visits with the previous light above and the new light below](rooms.jpg)

## Three evening visits

The [measurements](views.csv) alternate the two formulas in the order original, revised, revised, original. The machine used an RTX 3080 Ti and Chromium with ANGLE. The study request followed the evening routine to the gym. The kitchen view includes the approach to the table. The captures check the rooms in context. The shelf strip above is the fixed comparison.

The first two views took less GPU time in these runs. In the lounge the revised medians of 12.30 and 13.88 ms span both original medians. One run also had unrelated canvas errors. These numbers do not establish a speed improvement.

Use `node --test test/light-installations.test.mjs` for the light. The room comparison used `node bin/measure_coastal_views.cjs <output.json>` with the local server on port 8080, `COASTAL_VIEWS_AB=bff2e80cc3`, `COASTAL_VIEWS_TIME=2026-12-25T19:25:00-08:00`, `COASTAL_VIEWS_LIST=study,kitchen,lounge`, `COASTAL_VIEWS_SECONDS=3`, `COASTAL_VIEWS_WIDTH=1280`, `COASTAL_VIEWS_HEIGHT=800`, `COASTAL_VIEWS_FULLSCREEN=1` and `COASTAL_VIEWS_UNCAPPED=1`. The comparison preceded the new rowing motion.

## A second frame at the same time

The first visit logged eleven canvas errors. A second run caught the invalid gradient in Duh's portrait. Sampling a trip twice at the same time had divided the displacement by zero. Both paths now keep the last velocity and acceleration on that frame. `node --test test/duh-body.test.mjs test/duh-motion.test.mjs test/duh-travel.test.mjs` checks the contour, motion and trip. A fresh visit through all three rooms with the updated companion recorded zero page errors.

With the site on port 8080, run `node artwork/concepts/coastal-home/2026-12-30-strip-light/repeat.cjs` from the root. The [browser check](repeat.cjs) repeats exactly one timestamp during a short walk. At both 1,280 and 390 CSS pixels, the original companion stopped with a non-finite canvas gradient. The revised one kept moving. Both widths use desktop Chromium.
