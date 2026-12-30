# What grows beside the glass?

The [high roof](../2026-12-29-evening-cedar/README.md#where-the-roof-steps) steps down in three flat beds. The old planting still follows a hill. At the top of each set of pictures you can see leaves coming through the stone.

## Above the bedroom and the study

![Two bronze roof lights seen from above with the old planting, separate islands and a longer bed behind the glass.](south.webp)

I first left a separate island of shrubs on each side of the glass. From above, the islands made a second outline around every frame. I prefer the last drawing. The sage follows the upper ledge and the foreground stays open.

## Above the gym

![The same three planting studies from the steps to the gym roof.](gym.webp)

The lower bed turns the corner behind the gym. Standing on the stair I can look past the window. The stems and little sprays of flowers come from the [cliff garden](../../../../bin/coastal_flora.py).

The gravel follows the stone at [2,124 samples](garden.py). I left ten centimetres around the four sides of each frame and checked the space from the stone to 42 cm above it. Six foliage faces above the study and ten at the bedroom had bounding boxes in that space in the first drawing. In the last drawing none did. These [counts](fit.csv) include a separate check for foliage above and below the ledge. Some leaves on the old hill are now buried, especially over the gym.

The [five readings on the chair](../2026-12-29-evening-cedar/reading.csv) agree to five decimal places before and after planting. The [direct sun check](../2026-12-29-evening-cedar/beam.csv) also agrees at every point on the four dates. In both runs the skylight is an ideal opening. The opaque frames in the pictures come off before tracing the light.

## Repeat the drawings

December 29 on the PC, Blender 4.5.9. [The script](garden.py) swaps the planting locally in two areas of the study model. The old slope outside them stays in place. It tests static leaves, with no allowance for wind or growth. These are planting studies. The house and the garden in the browser are unchanged. The last version uses 77,685 triangles for the new plants alone. A version for a visitor would need less detail at a distance.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-roof-garden"
$out = ".jekyll-cache/visual-qa/roof-garden"
New-Item -ItemType Directory -Path "$out/stone" -Force
node "$study/../2026-12-29-evening-cedar/sun.mjs" "$out/stone"
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/garden.py" -- "$out/stone"
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/garden.py" -- "$out/islands" --islands
```

The input checks are in [the earlier study](../2026-12-29-evening-cedar/README.md#repeat-the-study). The PC keeps the first and final frames under `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-roof-garden/`.
