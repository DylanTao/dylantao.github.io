# A shadow above the doorway

December 27, 2026 · 3D-B · local build `48a11dcff`

I kept the [procedural finish](../2026-12-27-raking-light/README.md). Fine normal maps brought out a little more texture on the bedroom wall but took the first scene over its limit. Maps small enough to fit softened both the limestone and the cliff. I also found that the window and the doorway in the modelling file could give a misleading impression of how much sun reached the bed.

## Two hours, two surfaces

![From left to right, the live view, the original model traced in Blender and a second trace. The first two rows show the bedroom in the afternoon and near sunset. The next two show the bluff at the same times.](traced.webp)

I used the browser's eye, target, vertical field of view, direction to the sun and sunlight colour at 2 pm and 5:46 pm in La Jolla on October 23. The browser drew 1440 × 900 pixels. I used the same dimensions in Cycles on the 3080 Ti, up to 48 samples and the [shore study's camera and daylight setup](../../../../bin/render_coastal_shore_study.py). Exposure stayed at −0.35 in AgX. The bedroom lens was 52° and the cliff lens 54°.

The first column is the browser. The middle column is the unmodified house under that sky and sun. In the last column the bedroom has the two corrections below. On the cliff the last column shows the larger normal map. The original model lacks the browser's sediment bands and patches of salt weathering. The last two columns use the model's own surface colours. The comparison holds the light direction and the shapes in view. It cannot establish an absolute brightness target for the site. The browser and Blender have different indirect light, material and exposure calculations.

## The window and the wall

![Sunset in the browser, then the model with the window corrected, then the same model with the two broad wall faces shaded flat.](comparison.webp)

The low-iron glass in the modelling file had zero transmission. The browser [lets light pass its panes](../../../../assets/js/home-scene/glazing.mjs). I let shadow rays through just that material in Blender. This matters where a frame and its pane share an object. The first rays from the wall crossed the near and far faces of the pane, then went straight to the sky.

A dark patch remained above the doorway. It survived a direct light check with all shadow casting turned off. Smoothing across the inner corner had turned the wall's shading normal away from the sun. In a temporary copy I shaded just the two broad faces flat. At the centre of the actual browser view, a ray into the delivered mesh found the same wall. Its interpolated normal dotted with the direction to the sun gave 0.279, close to the flat wall's 0.272. The original model and the delivered house are unchanged.

## How large a grain

![From left to right, the control, 256-pixel maps and 64-pixel maps. Each material has a browser crop above its Cycles crop.](details.webp)

The top two rows show plaster. The bottom two show rock. The browser control has its usual procedural fine relief. The Blender control has the corresponding native material. For the other two columns I baked two periodic height fields into linear RGB normals and used the same maps and scale in both renderers. The plaster repeats every 75 cm, the rock every 1.2 m. Only the fine relief changes in the browser. The trial projects onto the wall and the chosen rock face. It does not solve every turn of the cliff.

| WebGL, late afternoon                     |  Live | 256 × 256 | 64 × 64 |
| ----------------------------------------- | ----: | --------: | ------: |
| Plaster, local contrast                   | 0.402 |     0.629 |   0.286 |
| Rock, local contrast                      | 0.324 |     0.442 |   0.279 |
| Plaster, change during a turn             | 0.040 |     0.063 |   0.034 |
| Rock, change during a turn                | 0.027 |     0.028 |   0.026 |
| Extra bytes for both maps at gzip level 6 |     0 |   124,959 |   9,052 |

Local contrast here is the mean absolute difference from a two-pixel Gaussian blur, in eight-bit greyscale levels. Change is the mean absolute second difference over 32 frames of a slow turn. I counted no reversals larger than six levels in either direction in the two 188 × 108 patches. A separate 256-sample rock crop in Cycles, with denoising off, changed by less than a tenth of an eight-bit level per channel on average with either map.

The [first-scene test](../../../../test/test_coastal_assets.py) counted 4,183,308 bytes before maps against a 4,194,304 byte ceiling. The smaller pair would leave 1,944 bytes for everything else, including loader code. Neither map ships.

## Shadows

I counted pixels below 32 on an eight-bit greyscale in the middle 1440 × 700 area, clear of the controls. Before and after the procedural change, the bedroom had 30,923 and 30,920 dark pixels in the afternoon and 72,967 and 71,431 at sunset. Neither close view of the bright rock had pixels that dark. The corrected bedroom trace still had 971,943 and 463,485 dark pixels. W6 is the place to study how much sky and reflected light reach the interior.

The Blender scripts, mesh and ray checks, rejected shadow passes, map generator, maps, browser code and original frames are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-window-check/` on the PC.
