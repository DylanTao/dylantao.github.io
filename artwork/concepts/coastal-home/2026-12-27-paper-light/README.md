# Where the light lands

December 27, 2026 · [W19](../../../../docs/todo.md#w19-the-folded-eave-and-the-tea-nook-as-painted-december-11) · local review branch `study/tea-light-1227`, based on `d5160311f`

Sirui pointed to [the November painting](../2026-11-21/folded-eave-and-tea-garden.png) on December 11. “You can see the great tree lighting from the outside light, and then how the paper lamp is illuminating the interior with like the teapot.” I wanted to know which shadows the house could make from the landing and whether the four glass leaves over the stairs could carry the folds in the drawing.

## One wall

![From the same tea garden landing, sandstone on the left and lime plaster on the right. The three rows show 3 pm, 5 pm and 7:15 pm.](wall.webp)

I would keep the sandstone. Plaster lifts the upper strip behind the cushions a little, but the maple never appears on it. At 3 pm, 1,384 of 1,599 rays from that face towards the sun hit the bedroom slab first. Only 16 reached sky. None hit the maple first. At 5 pm the sun is behind the face. The lower strip is a separate stone bearing, recessed 17 cm. I left it and the corner returns alone.

![Crops of the seat and tray. The 3 pm patch on the linen in the browser disappears with the roofs seated and returns when they lift. At 5 pm both have a line of sun across the orange cushion.](window.webp)

The 3 pm dapple on the linen depends on the cutaway. With the roofs seated, none of 2,044 samples on the seat had a clear path to the centre of the sun through the glazing. Some rays pass through both sides of a pane before meeting the bathroom or library roof. I lifted just `core_bathwing_liftaway_roof` and `core_estate_library_liftaway_roof` for the last column. The patch came back under the maple, where the [room cutaway](../../../../assets/js/home-scene/roof-lift.mjs) shows it. At 5 pm the narrow line on the apricot cushion and the sun on the tray agree in all three views. Keep the opening and let the patch follow the roof.

## One lamp

![Capping the top of the lantern takes a round patch off the ceiling. In both views of the tray the pot shades the foot of the right cup.](collar.webp)

I put a black stop inside the upper collar for the left column. In a 165 × 130 px patch near the centre of the ceiling view, opening the collar raised mean image luma from 38.6 to 71.2. Across the tray view the mean absolute change was only 0.42. These are display values out of 255, measured after tone mapping. The soft light on the cups comes through the paper. Keep the collar for the ceiling.

A 12.57° ray passed the opening, and a 13° ray struck the cane. Twelve probes around each foot at a radius of 22 mm met the tray within 0.01 mm. A ray from the source to the first foot meets the cup after the paper. On the way to the second it meets the lid of the pot. The browser's single angular light misses that interruption. A small local shadow from the pot is a better next test than turning the lamp up.

## A folded leaf

![The glass above the entrance at 3 and 5 pm. Clear leaves, evenly spaced stays, then a lifted central seam with finer ribs.](wings.webp)

I prefer the bottom pair. In the middle pair every bar competes with the rim. A finer fan lets the eye follow the longer seam towards the open side. A 135 mm lift crossed the next pane. At 55 mm the four skins cleared one another. I checked the 136 rim sections and 296 swept ribs by leaf. Each group meets only its own pane. No glass or rib intersects the planting. The collector, rain cups, chains, supports, planter and every perimeter vertex stayed put.

I sampled upward every 20 mm over the treads, plinth and approach flags. The lowest sampled clearance was 2.112 m under the original rim, 2.126 m under the glass and 2.126 m under the ribs. These are sampled distances, not a certification of the flight. The planting is already a three-stemmed toyon with berries and three grass beds, 12,589 planting triangles in all. I would keep this tree in place of the painted olive.

![The entrance in the browser, the temporary folded treatment and two closer views. At night the stair remains brighter than the canopy.](steps.webp)

In a disposable browser scene I raised the existing inner vertices and drew the ribs on the glass. All four leaves together still use 408 triangles. The first shader broke fine lines into dots. The second averages the amount of metal covering a pixel as the viewer approaches. It held up at six positions in Chromium. I would take this version to the next test. It still needs a cost comparison, other looks and a small screen before it belongs on the site. No visitor code, model, export or light cache changed in this study.

## How to repeat it

Use a copy of the house at `d5160311f`. The December 12 source is the file from `f89b94893`. The intervening listening-room work in `fd3fee306` and `5f5e45c61` and the tea garden fern in `1e45416c6` are included. [The script](study.py) checks the new SHA-256 before opening the copy. It never saves the house. Full-size plates, earlier attempts, measurements and logs stay on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-paper-light/`.

Run [capture.cjs](capture.cjs) from the repository root with Playwright Chromium installed and that revision served at `VISUAL_BASE_URL`. Set `REVIEW` to the isolated checkout. Use an empty scratch directory for `OUT`. In Blender 4.5.9 I used Cycles and OptiX on the 3080 Ti.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-27-paper-light"
node "$study/capture.cjs"
if ($LASTEXITCODE) { throw "Capture failed" }
$jobs = "check", "tea900-live", "tea900-lime", "tea900-cut", "tea1020-cut", "tea1020-live", "tea1020-lime", "tea1155-live", "tea1155-lime", "tea1155-cap", "tea1155-closed", "tea1155-up", "tea1155-stopped", "tea1155-feet", "stair900-clear", "stair900-fold", "stair900-ridge", "stair1020-clear", "stair1020-fold", "stair1020-ridge"
foreach ($job in $jobs) {
  blender --background --factory-startup --python-exit-code 1 --python "$study/study.py" -- $job
  if ($LASTEXITCODE) { throw "Failed $job" }
}
```

- **Camera and light.** The tea garden uses the Rooms landing, yaw 2.10, pitch −0.81, vertical field of view 76°. The stair uses the standing entrance eye and 70°. The crops come from 1280 × 800 frames. June 21 at 3 and 5 pm and December 11 at 7:15 pm are La Jolla times. The [shore script](../../../../bin/render_coastal_shore_study.py) sets the lens and Nishita sky from the browser sun. AgX Medium High Contrast and white balance stay fixed in each pair. Exposure is +2.55 in the sunken court by day, +2.1 at night and −0.35 outside. The 864 × 540 ceiling and tray checks use separate diagnostic cameras. The tray pair uses +3.7 to show both contacts. Daylight uses 48 samples, evening 96 and close views 192.
- **Model and proxies.** The browser supplies 19 meshes and 14,124 triangles in world space, including the gravel colour and normal maps and the paper texture. The original `kitchen_garden__celadon glaze`, `kitchen_garden__honey ash` and `kitchen_garden__garden lantern paper` are hidden from render rays. The new stand retains the table foot. Only face 0 of `core_finish_bedchamber_rock_fin__La Jolla bluff sandstone` changes for plaster. The model uses its own base finishes and skips the browser's procedural surface detail, sea, moving figures and weather. The low-iron material in the file has zero transmission. I mixed in 95.8% straight-through light on its panes so the frames still cast shadows.
- **Paper and glass.** The night proxy has a dim cool world, a 5 W point of 3 mm radius at the installation centre and one 74% translucent mix through the textured paper. This is a relative comparison, with no calibration between browser intensity and watts. The removable 38 mm black stop blocks the bore. For the entrance I used a clear mix or a scattering skin with 26% clear transmission on `core_entry_leaf_laminated_glass__facade low-iron glass`. The raised study also warms the material on `core_entry_leaf_rims__dark bronze`. The browser approximation retains the original rim and uses filtered lines in place of solid stays. It does not change the shadow map.
