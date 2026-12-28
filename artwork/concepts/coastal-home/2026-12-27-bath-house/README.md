# A room around the water

## December 27 · W13

The old bath had a privacy screen, but the landing and the bath shared the same air. The rock already made a good wall. I kept its curve and measured where the glass and timber would meet it, first at the water, then at the ceiling.

| Open landing                                      | Enclosed bath                                         |
| ------------------------------------------------- | ----------------------------------------------------- |
| ![The open landing behind the water](before.webp) | ![Oak doors behind the same tub and lamp](after.webp) |

The boards above the landing follow the rock. Two sheets of glass sit by the existing screens. The slot in the ceiling has a glazed cover under the sloping light well. The room view lifts that ceiling. Walk keeps it overhead.

![The same doorway from the hall and a step closer, with both oak leaves clear of the opening](threshold.webp)

Each oak leaf travels 55 cm. They share a sensor because a person arriving from the stairs approaches one side first. With a longer range, I could back all the way up to the curtain and the doors would still be open. At 1.18 m, the doors open before the threshold and close again on the landing.

## From the water

![The light between the cedar slats and the evening horizon above them](evening.webp)

The first upright crop lost the lamp. Of six angles, the most useful looked diagonally down the tray. The first test camera was too close to a wall. Walk and orbit have different sightlines, and the orbit collision check brought it forward another 30 cm. The final portrait camera starts there.

![The lamp and bather on a narrow screen in Realistic and Painted](upright.webp)

## Checks

- The 1280 × 800 daylight comparison uses the same camera and time on a GeForce RTX 3080 Ti. In Chromium, Walk opens both leaves and returns to the closed position after crossing in either direction. The resident crossed the threshold in ten recorded frames. Both leaves were fully open in all ten, then closed at the seated pose. The routine test checks half the stair rise within the original climb budget and the remaining walk within 18 seconds. The old checkpoint at 50 cm left 20.7 seconds of a 40.48-second walk.
- The portrait test projects the vertices above the water for all five figures. The browser check uses 390 × 844, 844 × 390 and 390 × 1000. This is a desktop viewport check. A physical phone remains a separate check.
- The shell adds 14 parts and 696 triangles. The first fit had 0.143 m² of visible overlap at the glass return. Neither the final Blender audit nor the decoded delivery found a new flickering face or an unclassified deep crossing on those parts. Existing house overlaps remain in the [full report](../../../coastal-home/reviews/house-2026-10-24/overlap-audit.json).
- The compressed shell increased by 3,961 bytes. The full first-scene estimate is 4,179,006 bytes under a 4,194,304-byte ceiling. It also passes using the previous compiler credit with 298 bytes to spare. The [new measurement](../../../../test/fixtures/first-scene-transfer.json) counts 158 modules and credits 320,000 of the 323,300 gzip bytes saved by the site compiler.
- This answers the architectural question. There is no model for heat loss or ventilation.

## Replaying the fit

Start from `35e1b5732`. Open its coastal home in Blender 4.5.9 and run [fit.py](fit.py) with a fresh scratch directory after `--`. Copy the generated `fit.blend` to `baked.blend` beside it and seed the scratch directory with the existing review’s `baked-light.json`. Run `bin/bake_coastal_light.py` against that copy with `--prefixes=core_ofuro_` and the scratch report. Run `bin/optimize_coastal_exports.py` against the baked file for `--only=home-shell`, with the models directory set to `raw` inside the same folder. Use `--active-geology-ao` and a fresh custody directory.

From the repository root, run [deliver.py](deliver.py) with the scratch directory as its argument. It copies the new compressed primitives into the existing streamed shell and registers both doors in the manifest. It keeps the old buffers and the original room partitions. After integrating the model, rebuild perch support, the static light field and lounge solar cache, then run both house overlap audits.
