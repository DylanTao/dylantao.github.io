# What the glass can see

I would keep the [stair change](../2026-12-29-uphill/README.md) at 17 on the way down and 16½ on the return. I would also keep the full leaves in the close views from above. The [shadow check](../2026-12-29-footlight/README.md) left one question open. Could the leaves disappear behind the wall but still show up in the roof glass?

## The house visitors see

The [nine positions](route.csv) on the stair all fall in the arrival hall, which uses the lounge for lighting and reflections. I checked the delivered models and the [room selector](../../../../assets/js/home-scene/walk-controls.mjs) both at tread height and with the raised eye from the return walk.

The [sea reflection](../../../../assets/js/home-scene/controller.mjs) runs outside. Only the two bathrooms have a material that qualifies for a [room mirror](../../../../assets/js/home-scene/interior-reflections.mjs). The [entrance glass](../../../../assets/js/home-scene/glazing.mjs) reflects the [sky capture](../../../../assets/js/home-scene/environment.mjs) and glints of light. That capture omits nearby planting. I found no live reflection of the garden to preserve from the stair.

## Six panes in the roof proposal

I sampled the two faces and four edges of each proposed pane at intervals of at most 5 mm, including the corners. I left out the new plants and anything in the stair model that might be transparent. From the middle of the stair and 40 cm either side, none of the 2,396,160 [sightlines](panes.csv) at stations 17, 16½ or 16 reached the glass. Each hit something solid at least 19 m before reaching its target. Even a perfect mirror at those sampled points would have been hidden.

The gate and both views from above did have a view of the glass. For those three cameras I tested one possible future finish, a perfectly smooth mirror on the six panes. I traced one reflected ray from each pane sample visible in both versions of the planting. A change counts when only one version puts a plant in that ray before the next solid surface. The model keeps the planting still.

| Camera | Screen      | Shared pane samples | Changed plant silhouettes |
| ------ | ----------- | ------------------: | ------------------------: |
| Gate   | 1440 × 1000 |                  44 |                         0 |
| Gate   | 2880 × 2000 |                 171 |                         1 |
| North  | 720 × 500   |               8,878 |                       236 |
| North  | 1440 × 1000 |              35,503 |                       858 |
| South  | 720 × 500   |               9,054 |                        43 |
| South  | 1440 × 1000 |              36,228 |                       164 |

At the gate, the one difference only appeared at double resolution. I would keep the lighter planting there if the glass follows the entrance finish. The [reflected rays](bounce.csv) give a reason to check the two close views again if the roof gets a local reflection. These counts are sensitive to the edge of a leaf. Normalizing the rays explicitly shifted the larger north view from 859 changed samples to 858. Both tests found zero clear sightlines from the stair.

This is a sampling test of an architectural proposal. It leaves out glare, roughness, refraction, colour changes inside a silhouette, indirect light and the cost of drawing the scene.

## Repeat

Run from the repository root with Node and Blender 4.5.9. The [room check](rooms.mjs) reads the shipped files and writes the test positions. The [sightlines](panes.py) use the same camera poses and building envelope as the [earlier walk](../2026-12-29-sightlines/README.md). No model is saved.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-well-glass"
$out = Join-Path $env:TEMP "garden-glass"
New-Item -ItemType Directory -Force -Path $out | Out-Null
node "$study/rooms.mjs" "$out"
node "$study/../2026-12-29-evening-cedar/sun.mjs" "$out"
blender -b --factory-startup --disable-autoexec -t 3 artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/panes.py" -- "$out"
```
