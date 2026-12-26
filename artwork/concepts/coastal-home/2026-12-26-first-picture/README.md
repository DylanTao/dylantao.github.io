# The air over the bath

December 26, 2026. Windows desktop, RTX 3080 Ti, Chromium with D3D11. W2, 3D-D and 3D-J.

![Steam lit by the lantern, with the seated lizard visible through the water](bath.png)

At 20:10 the lamp shines through the mist onto the end of the tray. That patch is easy to lose if the steam starts empty or the renderer draws it on the wrong side of the water. The still above matched the earlier one byte for byte at 544 × 460. The 350 × 352 phone pair also matched. Both pairs used reduced motion and the same occupant.

## What can stay still

At one point in the air, all three components of wind come from the same eight corners of the grid. A second set of eight corners supplies both density and temperature. Find the corners twice instead of five times. For cooling, the only things that matter about a cell's location are its height and its proximity to a wall. The 18 layers need just 54 pairs of rates. The source at the water and the rates are calculated once when the pool is measured.

The grid still takes 180 steps before the camera opens. It checks for cancellation and yields between steps as before. Live heat and the wind can change every step. The field uses 6,720 more bytes, including the new scratch space. The six taps per ray step, grid, clock and materials stayed the same.

| Eight pairs, alternating order                 |  Previous |   Revised |
| ---------------------------------------------- | --------: | --------: |
| Node, six simulated seconds                    | 411.09 ms | 267.62 ms |
| Node, one active step                          |   2.30 ms |   1.50 ms |
| Chromium, compiled code, six simulated seconds | 439.60 ms | 295.25 ms |
| Chromium, compiled code, one active step       |   2.45 ms |   1.65 ms |

Each entry is the median of eight measurements, with 60 active steps per run. The clocks cover the computation alone. [Replay the fields](replay.mjs) from the repository root with Node. The script reads the earlier version from `b2e4e4c50`. After warmup and after each of 30 changing inputs, every density, temperature, atlas byte, sample and physical diagnostic agreed on four grids. The cases include a 40-layer field and unequal spacing along the three axes.

## A separate clock for opening the room

| Visit                    | Press to ready, before → after | Longest main thread task, before → after |
| ------------------------ | -----------------------------: | ---------------------------------------: |
| Bath, still              |              17.109 → 17.340 s |                             923 → 596 ms |
| Study, moving            |              17.386 → 17.603 s |                             800 → 977 ms |
| Study, moving            |              16.725 → 17.214 s |                             806 → 515 ms |
| Bath, still, phone width |              17.536 → 17.083 s |                           1,361 → 566 ms |

The whole room opened later in three pairs. In all eight visits the light cache was restored, the steam finished before the mirrors and the same scalar values reached the first picture. The moving study frames were free to advance. Only the still bath pairs are pixel comparisons. One earlier attempt was interrupted by the local preview reloading and is excluded.

Run [the room comparison](rooms.cjs) from the repository root. Save the previous compiled `steam-density.mjs` as `.jekyll-cache/visual-qa/first-picture/old-served.mjs` before rebuilding the preview. Run the script with arguments `control-bath-plain-a live-bath-plain-a live-b control-b control-c live-c live-phone-bath-plain-d control-phone-bath-plain-d`. The script expects the local preview on port 8080 and instruments the December 26 compiled controller. It uses a fresh browser for each visit. A narrow viewport on this GPU does not reproduce a phone's processor.

Starting shader work while steam was still warming more than doubled the longest task in both trials. A worker, shorter timer queues and grouping steps by elapsed time gave no consistent improvement to the full visit. Leave the scheduling alone. Two further traces followed both shader passes. In the study and bath the first pass met 481 materials in 81 batches. Submitting them took 539 and 768 ms. Waiting for the outstanding programs to fall to the ten-slot limit took 10.80 and 11.91 seconds, overlapping some room and lighting work. The final pass then waited 3.17 and 2.72 seconds at the end of its queue. These waits include time the browser spent on other tasks.

Next, vary the first pass's limit alone in the same two rooms. Keep the current limit if the first picture slips or the longest tasks grow. Leave the final checks for linked programs and reflected views in place.

## The leaves remember which way the wind blows

[A second check](leaves.cjs) decodes the actual clifftop mesh. Of 254,967 vertices in the 27 primitives with sway, 241,308 have a nonzero motion weight. Storing even two 16-bit offsets per moving vertex for eight seconds at 30 Hz would use 231,655,680 bytes uncompressed. That is one particular playback format. It says nothing about the cost of a shared, compressed wind field.

At 3,456 sampled vertices, the median distance between the two ends of an eight-second afternoon loop was 1.89 mm. The 95th percentile was 10.55 mm. Comparing the same instants in the afternoon wind and at midnight gave a 95th percentile of 30.18 mm. These are displacements in the model, measured with the shader's CPU counterpart. Keep the response to the wind live. The [earlier duvet test](../2026-12-25-duvet-normals/README.md) found a similar reason to keep the fabric responsive to its occupant. Water interacting with the visitor still needs its own comparison.
