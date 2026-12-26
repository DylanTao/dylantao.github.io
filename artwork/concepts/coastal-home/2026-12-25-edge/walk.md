# The first step and the bar

At the front door, press Walk. Eleven sets of details arrive. The last thing holding up the first step was usually the finish on a bar in another room. In the four control visits, the listening room came last every time.

The first trial collected all the meshes that share a finish in one pass. It also let the browser finish a few cheap jobs together before yielding. That saved time at the very end of the job, but one of the two walks took nearly two seconds longer.

The second trial starts the finishes while the new geometry is being prepared. A visible piece keeps its old surface until the whole room can change in one frame. On a renderer without parallel compilation, the room waits for the texture upload and skips the extra program preparation.

## Four pairs of visits

| Visit | Walk, before | Walk, after | Longest frame, before | Longest frame, after |
| ----- | -----------: | ----------: | --------------------: | -------------------: |
| 1     |       7.69 s |      6.21 s |                264 ms |               298 ms |
| 2     |       6.92 s |      6.65 s |                384 ms |               405 ms |
| 3     |       9.87 s |      8.09 s |                431 ms |               368 ms |
| 4     |       5.92 s |      6.16 s |                373 ms |               211 ms |

Walk measures the interval from requesting the button click until walking becomes available. The median fell from 7.30 to 6.43 seconds. The last pair went the other way. Starting the clock at full screen instead gives two faster and two slower visits. The longest frame also improved twice and worsened twice. Opening 3D still took about 20 seconds.

All eight visits reached the entrance, walked forward and drew the ocean reflection at 640 × 360. The revised visits still checked two or three shader programs twice. Check the wait on integrated graphics before drawing broader conclusions.

## Two rooms waiting on the same shader

The geometry and the finishes could both start waiting before the graphics driver finished one program. Each then read its uniforms and attributes. A [test with two simultaneous waits](../../../../test/coastal-roof-lift.test.mjs) caught both reads. The second queue now recognises a link that the first resolved between polls. Replacing the graphics handle still requires a fresh check.

On two further walks the browser recorded 32 link checks each, with no repeats. The ocean reflection stayed at 640 × 360 and the visitor walked 2.97 and 3.02 metres. Those two runs shared the machine with a site build and took 7.34 and 8.26 seconds to enter Walk. They check the duplicate reads and stay separate from the timing comparison.

## Repeat the walk

Use [walk.cjs](walk.cjs) with the local site on port 8080. From the repository root, run it with Node and give each visit a unique name. A name containing `base` replaces only the preparation code with its version from `01234bedb`. Pass `--original-queue` after the name on both visits to repeat the comparison before the duplicate check was fixed. Alternate the order. The first two pairs used the early coast, the last two the revised hillside. Each pair keeps the same terrain.

The [measurements](times.csv) include the two earlier trials. Times are in milliseconds. The bar columns run from the request to preparation and attachment. The frame columns come from the scene’s rolling sample. Each visit used a fresh Chromium browser, Direct3D 11 on an RTX 3080 Ti, 1920 × 1080, the realistic look, the lizard and a clock fixed at 1 pm Pacific on October 23. The local archive holds the per-visit traces and screenshots alongside the [coast study](README.md).
