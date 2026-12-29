# Where the water lands

December 28, 2026 · PC · [Workout garden](../../../../docs/todo.md)

The spout used to look like a dark panel sitting on blue glass. The gathering water and the vertical sheet shared the entrance channel’s travelling waves. From the rowing machine the two surfaces looked still.

![The same trough at seven in the morning, before and after](trough.webp)

The sheet starts at the bronze lip. Its fine ridges stretch with the time it takes water to fall half a metre. Near the bottom, entrained air returns more of the light that reaches the stone trough. On the horizontal surface a wave moves away from the whole 65 cm contact line, curving around both ends. It loses amplitude before reaching the end of the basin.

The water still follows the surveyed mesh and the shared animation clock. The normals and light response are an approximation. There is no particle solver, displaced waterline or extra splash geometry. The entrance keeps its earlier channel waves.

![The basin, lawn, rowing machine and view back across the garden](terrace.webp)

## Matched views

The four morning views used the same eye points at 1200 × 810 with motion reduced. No page or shader errors were recorded. The second set includes the [planting](../2026-12-28-workout-garden/README.md), [stone](../2026-12-28-sandstone-beds/README.md), lamp and hair changes. These counts cover the whole rendered frame, including passes.

| Camera | Draw calls before | Draw calls after | Triangles before | Triangles after |
| ------ | ----------------: | ---------------: | ---------------: | --------------: |
| Trough |             1,178 |            1,180 |        2,149,900 |       2,144,976 |
| Mat    |             1,336 |            1,338 |        2,434,832 |       2,429,908 |
| Row    |             1,682 |            1,684 |        2,981,199 |       2,976,275 |
| Pool   |             1,590 |            1,592 |        2,491,878 |       2,486,954 |

The water test checks shared shader code with distinct surface inputs. Rebuilding the static light field also required a new lounge sunlight table because the geometry fingerprint changed. Keep the field, table, inventory and manifest together. These captures do not measure animation speed. Raw views and the camera script are in the PC evidence archive under `2026-12-28-sedge`.
