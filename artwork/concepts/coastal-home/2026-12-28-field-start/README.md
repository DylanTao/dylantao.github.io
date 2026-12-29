# How many messages does it take to walk?

December 28, 2026 · [W2](../../../../docs/todo.md#w2-speed) · Windows PC · local main at `a34f6ade1`

The browser used to send the house to the worker one piece at a time. At the gate that took 865 messages for geometry, plus one to start and two to ask for a map. The first map lets me walk. The second adds the distant surfaces.

![Looking down the first steps from the entrance after Walk became available.](entry.webp)

## Keep the first 56 together

I send at most 64 pieces at a time and end a group early at the boundary of the first map. Here all 56 nearby pieces fit in one group. The other 809 go in thirteen more. The worker stops sending progress after the first map. An old page can still send a single piece. If the worker fails, the page still has the original geometry.

I recorded the transfers from this entrance and played them through one Chromium worker in both forms. Each of the [14 replays](runs.csv) started a new field. At each of the two replies I compared every byte of the lower and upper bounds, surface materials and counts with the first run. All matched.

| Median of seven runs | Single | Grouped |
| -------------------- | -----: | ------: |
| Messages to worker   |    868 |      17 |
| First map            |  61 ms |   57 ms |
| Complete map         | 946 ms |  860 ms |

The second map came sooner in six pairs. The first map barely moved. In [four full visits](worker.csv) the time from requesting full screen to standing at the gate ranged from 10.17 to 12.65 seconds. The first map took 343 to 644 ms from launching the worker, with only 57 to 65 ms between initialization and preparing the first reply. The wait varied most before the worker even started. The [earlier trials](../2026-12-28-step-timing/README.md) explain why I kept the existing shader order.

The replays isolate message delivery and calculation after switching back to 2D. They cannot predict the time to enter on a phone. The four visits used a temporary version of the grouped sender and local clocks. The final replay used the built site and the same worker for both protocols. The browser also walked to the living floor and back. I kept the full geometry.

The measurements, failed probes, scripts and captures are in the PC archive at `tools/out/2026-12-28-field-start`. The first probe mixed in the camera worker. I discarded it and recorded just the Walk worker for the table.
