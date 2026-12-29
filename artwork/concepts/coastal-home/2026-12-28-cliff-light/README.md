# Sun on the bluff

December 28, 2026 · Y21 · Windows PC · Geometry at `92cf65f51`

[The bloom trial](../2026-12-28-pacific-bloom/README.md) began with a picture of the house. This time I gave both renderers the triangles of the beach and cliff. Each had to work out which rock was in front and how much sunlight reached its face. Most of the differences above two colour levels led back to the same few triangles at the far end of the beach.

![The cliff in the afternoon and evening, with WebGL above and WebGPU below. The wet sand goes dark as the bluff turns orange.](coast.webp)

Left to right, 2 pm and 7:30 pm in La Jolla on June 21. WebGL above, WebGPU below. I chose a view looking north along the bluff after the first view faced an opening where the house belongs. The blue is a backing for this illustration. The tests use the full frames before resizing and leave the empty background transparent.

## The finish on the rock

The site's Draco loader decoded [coast.glb](../../../../assets/models/home/coast.glb). I kept the eight stone and sand pieces and omitted the glass at the tide pool. The two programs received the same 70,481 vertices and 128,518 indexed triangles, with the model's normals and a tint at each vertex multiplied by the material's base colour. The camera looks from `[10, -2.6, -29]` towards `[26, -3.1, -17]` with a 37° vertical field of view.

[The solar clock](../../../../assets/js/home-scene/daylight.mjs) gives the direction of the sun. [The atmosphere model](../../../../assets/js/home-scene/atmosphere.mjs) supplies its apparent elevation, the direct light, the sky irradiance and the colour of the ground. In this study the sky and ground light a hemisphere each. Both renderers evaluate the incidence of the sun and the share of each hemisphere **per pixel**. Moving the sun changed the mean absolute RGB reading by 97.68 levels on the 0–255 scale.

I used a matte finish to isolate the diffuse light. [The reference](draw.mjs) uses [Three r164](../../../../assets/js/vendor/three-r164/LICENSE), its double-sided Lambert material, a directional light and a hemisphere light. [The WebGPU program](cliff.wgsl) works in the same view space and uses [the earlier display curve](../2026-12-28-pacific-display/display.wgsl), exposure 1.05, no shadow lift. Both use one sample per pixel.

## Where the two pictures differ

Before the first draw I set three limits on pixels covered in either image. Coverage had to agree on more than 99.95% of them. Fewer than 0.1% could differ by more than two levels on any RGB channel. Mean absolute error across all three channels had to stay below 0.1 level. I also required the rock and sand to occupy more than a tenth of the frame and the change of hour to move the average by more than five levels.

| View             |   Covered | Coverage differed | RGB changed | Over two levels | Largest difference | Mean absolute error |
| ---------------- | --------: | ----------------: | ----------: | --------------: | -----------------: | ------------------: |
| 1440p, afternoon | 2,408,450 |                 1 |         215 |              31 |                200 |             0.00074 |
| 1440p, evening   | 2,408,450 |                 1 |         154 |              31 |                116 |             0.00079 |
| 2160p, afternoon | 5,419,069 |                 0 |         364 |              35 |                 67 |             0.00038 |
| 2160p, evening   | 5,419,069 |                 0 |         224 |              35 |                117 |             0.00037 |

![Native 4K crops around the largest changes. Left, two stones meet at the bottom of the cliff. Right, a stippled line on the outer edge of the headland. WebGL above and WebGPU below.](edges.png)

The close view at right shows dark speckles in both pictures. I cast [a ray through each pixel](contacts.csv) that differed by more than two levels. At 2160p, 34 of 35 rays met **two opposing faces on the northern end of the model** at exactly x = 76 m. Their depths agreed to within 2 × 10⁻¹⁴ m. Triangles 1073 and 1198 of the combined mesh met on 17 of those rays. The remaining ray hit two stones about four millionths of a metre apart. At 1440p, 29 of 31 rays met that same end face. One hit two close surfaces on the bluff. One grazed the wet sand where coverage changed.

[A second check](inspect.mjs) found all three vertices of each of the nine implicated triangles on the same plane. I followed those 63 rays through the original meshes for the adjoining land, plants and house shell. None intercepted a ray before it reached the end of the cliff. A useful next check is that thin patch in the live scene, where haze, clipping and changes in detail may affect what a visitor sees.

## Cost of one draw

Four fresh Chromium 145.0.7632.6 processes on the Windows PC. WebGL2 reported an RTX 3080 Ti through ANGLE D3D11 and WebGPU reported NVIDIA Ampere. In each pair I reversed which API drew first. Each API drew each still twice. The [full-frame hashes](runs.csv) matched on repeat, including a separate run for the rays.

| Resolution  | WebGL first, ms | WebGPU first, ms | WebGL per draw, ms | WebGPU per draw, ms |
| ----------- | --------------: | ---------------: | -----------------: | ------------------: |
| 2560 × 1440 |    113.4 / 64.9 |    204.7 / 285.2 |      0.109 / 0.113 |       0.153 / 0.125 |
| 3840 × 2160 |    140.1 / 50.4 |    177.5 / 254.0 |      0.181 / 0.175 |       0.234 / 0.241 |

First draw starts with context or device acquisition and includes geometry upload, shader preparation, drawing and a one-pixel read. It excludes browser startup, imports, mesh decoding and the common lighting inputs. Each steady figure is the median elapsed time of eleven groups of 32 afternoon draws after two warm-up groups, divided by 32. Each group ends with a one-pixel read. WebGL draws to its canvas. WebGPU records each group into one command buffer and draws into an RGBA8 texture. These timings include driver and readback costs.

The two geometry buffers total 4,079,532 bytes per renderer. A single colour attachment takes another 14.06 MiB at 1440p or 31.64 MiB at 2160p. WebGL reported 24 depth bits. WebGPU used `depth24plus`. Physical allocation, driver copies and the whole scene's memory remain unmeasured.

**Keep WebGL.** It was faster in all four measured comparisons. The test covers one indexed draw with diffuse light. The live cliff's rock texture, specular response, bounced light field, shadows, neighbouring land, water, reflections and moving camera still need comparison.

## Repeating the test

From the repository root with Playwright Chromium installed, use an unused output directory. [The harness](measure.cjs) answers browser requests from the local checkout. No site server is needed. The hardware check expects this PC's NVIDIA adapter.

```powershell
$env:OUT = ".jekyll-cache/cliff-light-repeat"
$trial = "artwork/concepts/coastal-home/2026-12-28-cliff-light/measure.cjs"
node $trial
node $trial probe
node "artwork/concepts/coastal-home/2026-12-28-cliff-light/inspect.mjs"
```

Each run saves the measurements, a reduced view and unscaled crops centred on the largest errors. The probe adds intersections from the first two surfaces along the ray. Pixel coordinates start at the top left. Face numbers start at zero in the joined index buffer. The final command checks the archived rays against the native meshes. The two images here come from `3840-first`.
