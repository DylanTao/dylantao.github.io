# Before the pen arrives

December 28, 2026 · Little La Jolla

Opening 3D on a slow connection showed a caption, a progress line and an empty stretch of page. The pen drawing came from the controller we were waiting for. I drew the house, its bluff and the sun on the Pacific in the page itself. The white and black sheets use their own ink.

![A blank view at upper left, then Photoreal, Cosmic cel, Field notes, Graphite noir, Silkscreen, Brushwork and Thermal print.](day.webp)

![The same comparison in the evening on a narrow screen with reduced motion.](dark.webp)

I held the controller request open on each visit. [The 14 samples](coast.csv) compare the same part of the page with and without the drawing. The clock starts after switching to 3D. All 14 checks saw the drawing within a second. No extra request, elapsed-time estimate or invented progress. Returning to 2D hides it. Full screen waits for the controller and Rooms waits for the picture.

![Each row shows the coast, the actual drawing in progress and the live study.](handoff.webp)

The left column comes from the delayed request. For the next two I let the controller start, held the reader model, then let it finish. In every look the live canvas was transparent under the room drawing. Once the picture settled, the live canvas was opaque and the pen was gone. The [browser checks](../../../../test/visual/desk-scene.spec.js) include leaving during the first import and trying again, waiting for the model and counting the strokes against the work done.

These are local Chromium visits on a PC. The dark phone views use touch emulation with reduced motion. The full captures, scripts, timing records and checks stay in the local `2026-12-28-first-marks` folder.
