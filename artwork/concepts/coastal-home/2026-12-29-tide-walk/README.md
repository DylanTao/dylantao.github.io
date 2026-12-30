# At the water's edge

I followed the lift passage to the nearer pool, walked out to the other one and looked back at the cliff. At eye height a pale strip of sand ran between the water and the lip of the rock. A second, much straighter line cut across the water.

![Both pools at noon and in late afternoon, before and after the change in tint](comparisons.webp)

## Where the water ends

The stone crest has a wavy outline. The original water was a plain ellipse. Of 512 sections through each bowl, the surface stopped short in 182 on the west side and 193 on the east. The widest gaps were 58 and 85 mm. I first counted just the golden sandstone. The rest of the inner wall is in the adjoining bluff material. Both pieces meet at the same positions.

I lowered the seaward side in places and followed the existing outline with the water. The [cross sections](sections.mjs) now put the water’s edge within the stone at all 1,024 samples. The [regression test](../../../../test/coastal-pools.test.mjs) also slices both walls at the water level and checks five points on each of the 512 segments. Both pools together still use 124 triangles for the water.

The water surface used to catch a foot before the visitor reached the bottom. Walk now uses the sand and rock. I checked the [round trip and the way out](../2026-12-29-rock-rim/README.md) separately from the camera views.

## What the water covers

I traced a ray on either side of the diagonal. One hit sand under the water and one hit dark sandstone. The tint reached its limit at 31 mm. The change in material was still visible through it at roughly 76 mm.

I kept the shallow tint and let it grow stronger from 18 to 74 mm. The map reaches 78 mm at the same one millimetre precision. Both 64 by 64 maps still share 8 KiB on the GPU. A small lift in green and blue kept the deeper part from looking black in shade. The brightest version turned the lit pool milky. The final version keeps some of the bottom visible. Ripples still use the ocean clock. The colour is an approximation of a shallow film. There is no refraction pass.

## Check from standing height

[Noon](final.json) and [late afternoon](dusk.json) each follow thirteen views with the same camera settings. The pair above uses the fitted rim on both sides. On the left I kept the earlier tint and map. An early comparison failed to compile because I changed the first film calculation in a shared shader file. That one belongs to the ocean. I repeated the test with the change confined to the pools. Both comparison runs and both final runs finished without page or shader errors.

To check either light from the repository root, start the local site on port 8080. Set `$env:NODE_PATH=(Resolve-Path node_modules).Path`. Run `node artwork/concepts/coastal-home/2026-12-29-tide-walk/finish.cjs OUT` with a fresh output directory. Set `$env:PM=1` for afternoon. The lab holds the clock and surface time still. Its bottom caption stays on the scheduled room. I used the position and camera evidence to check where the visitor stood. These are individual standing views. The continuous trip uses the separate collision test.

With `$env:ALL=1`, both views repeat at 1440 by 1000, 1280 by 800, 768 by 1024 and 390 by 1000. This resizes a desktop browser. It gives no timing for a phone. The crest remains visible below each pool from all four sizes. The larger rock above the western pool still looks faceted.

[Replaying the larger pool](../2026-12-29-deep-wgsl/README.md) compares the same moving highlights on WebGL and WebGPU. The [first scene estimate](budget.csv) counts each figure separately.
