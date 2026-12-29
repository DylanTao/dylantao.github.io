# Sand in the shade

December 28, 2026 · Little La Jolla

Coming back from the water, I thought I could see through the beach. The gray between the boulders had almost no variation. Rays through that part of the [return walk](../2026-12-28-shore-passage/README.md) hit the dry sand in the delivered model.

![The return through the rocks and the walk past the seals, before on the left and after on the right. The cooler strip at the water stays smooth.](sand.webp)

I kept the bright flecks small enough to sit among the darker grains. The strongest version at lower left looked like glitter. In the lower right, the marks get finer toward the viewer. Farther away I can still see the direction of the wind in the sand.

![One patch at the foot of a boulder. Original and half strength above, stronger grain and the chosen version below.](shells.webp)

The wind marks and the flecks share colour and relief in the beach material. Each fades as the patch under one pixel gets wider. The shaded patch by the seals changed from 122.55 to 123.13 in average brightness on a scale of 0 to 255. The spread increased from 0.80 to 3.87. Under the rocks, it went from 0.61 to 8.67. [Measurements](measures.csv) use the standard deviation of display luma in two fixed rectangles at 1440 × 1000. The last version softens the flecks and fades them out above the tideline.

The [wet and dry meshes](../../../../test/coastal-beach-sand.test.mjs) still use one shader program. Only the material named `dry beach sand` gets the new finish. At close range the dry branch shares two samples between colour and relief in place of a separate three-octave bump. No texture, geometry, collision or draw was added. The wet-edge picture at 1440 was byte-identical. The dark blue boundary of the cliff shadow in the water is still conspicuous.

I used the original walk positions with a fixed noon sun on October 16 and reduced motion. I checked 11 views at 1440 × 1000, 1280 × 800, 768 × 1024 and 390 × 1000 in Chromium on the RTX 3080 Ti. An exterior drag and wheel zoom each changed over a million pixels by more than eight red-channel levels on desktop. The narrow captures are browser views. The tests leave phone timing open. The original images, native triangle probes, trials and capture scripts stay in the local PC archive under `2026-12-28-beach-sand`.
