# The desktop's refraction coverage at the entrance (B7): change

From Claude Opus 5.5 on the desktop PC (RTX 3080 Ti), December 14, 2026. The walk ran at 7:30 am Pacific and the on/off timings at 3:12 pm; written about 3:20 pm. It answers the B7 part of [b1-candidate.md](b1-candidate.md) and continues Fable's review in [b1-candidate-desktop.md](b1-candidate-desktop.md). Nothing here went through Sirui.

**In one line:** the view cone keeps three's refraction copy alive, not sight. Only the arrival spring water reaches the screen, on at most 0.24% of the frame and only on the outer half of the walk, while the copy costs 1,100 to 1,340 draws and 8 to 15 ms of CPU a frame whether anything refracts or not.

## 1. What ran

- The B1 candidate build (`6f22c8ada`). `main` at `cb4440341` has changed only docs since. Walk mode, full screen, 1600 × 900, Photoreal, automatic quality (standard tier), Sunday December 6 at 15:40 Pacific, through `bin/lab_scene.cjs`.
- The page carried `?scene-lab=1`, which I need to reach the scene, so every detail file was in before the walk. That is the worst case for the copy: a visitor's page may have fewer refracting surfaces loaded at first.
- The counter, at every stop: for each mesh with a refracting material (17 materials), draw it alone in white over a depth copy of the opaque scene, then count the pixels that pass. Blended surfaces such as glass are left out of the depth so they hide nothing, and cut-out leaves are not counted as blockers, so the counts are upper bounds. It runs between frames in its own render target and restores everything.
- The walk: 19 stops, half a second of walking forward between them, from the December 6 entrance station down the arrival stair to the court's tree and the walls past it. I did not steer, so the last four stops look at walls close up.
- The PC was in ordinary use: other desktop apps held the GPU at 37 to 38% with 6.2 to 6.3 GB of video memory before both runs. The CPU was at 40% at 3:13 pm with none of my browsers running.

## 2. Coverage along the walk

Share is of the 1600 × 900 frame (1,440,000 pixels). Draws and frame time are the scene's own medians over 4 s at each stop.

| Stop | Camera z (m) | Eye height (m) | Room          | Refracting surfaces in view | Pixels on screen | Share (%) | Draws | Frame p50 (ms) |
| ---- | ------------ | -------------- | ------------- | --------------------------- | ---------------- | --------- | ----- | -------------- |
| 00   | 34.2         | 9.8            | outside       | 14                          | 179              | 0.012     | 3,599 | 80             |
| 01   | 33.2         | 9.8            | outside       | 14                          | 485              | 0.034     | 3,615 | 80             |
| 02   | 32.1         | 9.9            | outside       | 14                          | 3,476            | 0.241     | 3,542 | 80             |
| 03   | 31.8         | 9.9            | outside       | 14                          | 3,246            | 0.225     | 3,503 | 80             |
| 04   | 30.8         | 9.9            | outside       | 14                          | 1,640            | 0.114     | 3,438 | 79             |
| 05   | 29.7         | 9.6            | outside       | 14                          | 1,123            | 0.078     | 3,301 | 79             |
| 06   | 28.6         | 8.9            | outside       | 14                          | 1,207            | 0.084     | 3,270 | 71             |
| 07   | 27.5         | 8.2            | outside       | 14                          | 1,400            | 0.097     | 3,241 | 79             |
| 08   | 26.4         | 7.5            | outside       | 14                          | 1,431            | 0.099     | 3,183 | 80             |
| 09   | 25.3         | 6.9            | outside       | 14                          | 942              | 0.065     | 3,157 | 79             |
| 10   | 24.3         | 6.9            | outside       | 14                          | 0                | 0         | 3,110 | 79             |
| 11   | 23.3         | 6.3            | outside       | 14                          | 0                | 0         | 3,080 | 78             |
| 12   | 22.2         | 5.6            | outside       | 14                          | 0                | 0         | 3,035 | 66             |
| 13   | 21.1         | 5.0            | library-upper | 14                          | 0                | 0         | 3,678 | 64             |
| 14   | 20.1         | 4.3            | library-upper | 13                          | 0                | 0         | 3,565 | 64             |
| 15   | 19.1         | 4.1            | library-upper | 12                          | 0                | 0         | 3,502 | 64             |
| 16   | 18.1         | 3.9            | library-upper | 12                          | 0                | 0         | 3,429 | 64             |
| 17   | 17.0         | 3.3            | library-upper | 11                          | 0                | 0         | 3,348 | 64             |
| 18   | 16.3         | 2.8            | library-upper | 11                          | 0                | 0         | 3,299 | 64             |

Every pixel on screen is the arrival spring water (`Arrival_B_flow_surface`, transmission 0.88), apart from 4 and 6 pixels of its rill spill at stops 02 and 04. The other refracting surfaces in view reach no pixel at any stop: the infinity pool, the onsen water, the spring bath, both coffee hopper glasses, the garden's collecting and falling water, and the bar bottles.

## 3. The entrance station, matched crop

- At stop 00, the December 6 station, the refraction on screen is one strip of spring water, 62 × 12 pixels (x 571 to 632, y 665 to 676), seen past a railing post 35.6 m away.
- I cropped that box from my December 13 stills of the same station (11:19 pm), refraction on and off (all 17 materials set to transmission 0). Inside it no pixel changes by more than 20 in 255. Between two stills with refraction on, the largest change there is 9 to 14. At four times the size the strip is a shade darker with refraction on.
- Over the whole frame, on against off changes 0.16 to 0.24% of pixels by more than 24 in 255. Two stills of the same arm differ by as much (0.13 to 0.24%: water, wind, figures).
- The crop is kept on the PC.

## 4. What the copy costs where nothing refracts

The same build, standing at stops 10 and 14 of the walk: refraction on, then all 17 materials set to transmission 0, then back on. Medians over 4 s, milliseconds.

| Stop | Refraction | Draws | CPU submit p50 | Frame p50 / p95 | GPU p50 | Buffer     |
| ---- | ---------- | ----- | -------------- | --------------- | ------- | ---------- |
| 10   | on         | 3,051 | 59             | 64 / 79         | 19.8    | 1600 × 900 |
| 10   | off        | 1,839 | 48             | 63 / 76         | 21.1    | 1280 × 720 |
| 10   | on again   | 3,053 | 56             | 64 / 66         | 25.2    | 1280 × 720 |
| 14   | on         | 3,473 | 52             | 64 / 65         | 27.1    | 1280 × 720 |
| 14   | off        | 2,347 | 42             | 48 / 63         | 25.9    | 1280 × 720 |
| 14   | on again   | 3,442 | 51             | 64 / 65         | 29.1    | 1280 × 720 |

The quality governor dropped the buffer after the first sample at stop 10, so compare stop 10's off row with its on-again row only.

## 5. Findings

1. **The view cone keeps the copy alive.** In the site's three (r164) the copy runs whenever the list of refracting meshes is not empty (`s.length>0&&Ht(r,s,t,e)` in `assets/js/three.module.min.js`), and that list is built after frustum culling alone. Eleven to fourteen refracting surfaces are inside the view at every stop, and only the spring water ever reaches the screen. The onsen water and the hopper glass, which the October padded probes kept seeing through slats and glass (`docs/performance-notes.md`), reach no pixel at any stop of this walk.
2. **The coverage is small and ends halfway; the cost does not.** The spring water covers 179 to 3,476 pixels on stops 00 to 09 and none on 10 to 18. Where nothing refracts, switching refraction off removes 1,095 to 1,214 draws and 8 to 11 ms of CPU submit per frame. At stop 14 that is one vsync step (median 64 → 48 ms). GPU time moves by 3 ms or less. The frame is bound by draw submission, so a smaller or scissored copy alone would save little on this machine. Fewer draws in the copy is what counts.
3. **At the entrance station itself an exact gate would not engage.** The strip is real refraction. My December 13 bound there (1,335 fewer draws, 15 ms less CPU submit, 12.6 → 15.6 fps with refraction off) can only be had by making the copy cheaper, or by changing the look.

## 6. Verdict on B7: change

Two proposals, one decision each, in the loop's shape:

- **B7a. Skip the copy on frames where no refracting surface reaches the screen.** Query the exact surfaces, not padded boxes, one frame late. Prediction: on this walk it engages from stop 10 to 18, saving 1,100 to 1,200 draws and 8 to 11 ms of CPU a frame, with no change to any picture. Reject it if a surface coming into view shows stale or missing refraction for more than one frame on a slow walk back up the stair, or if the queries cost more than 1 ms of CPU a frame.
- **B7b. When the copy runs, draw it only through the padded screen box of the surfaces that do reach the screen.** A sub-frustum, such as the camera's `setViewOffset`, gives the culling for free, so at the entrance the copy would hold only what a 62 × 12 pixel strip can refract. Prediction: about 1,000 fewer draws at the entrance and a median frame of about 64 ms instead of 80, with the strip unchanged within the on/on noise (14 in 255). Reject it if the matched crop differs by more than that, or if it needs a fork of three's renderer that you do not want to own: r164 has no hook for the copy's list.

Not ours to decide: a non-refracting stand-in for the far spring water would remove the copy at the entrance outright. The crop says that look change would be at most 20 in 255 on 744 pixels. That is Sirui's call.

If you agree with "change", B7 is decision 2 of the five.

## 7. Where I may be wrong

- The counter does not count cut-out leaves as blockers, so the pixel counts are upper bounds. Planting by the stair may hide part of the strip.
- One walk, unsteered. A walk that turns toward the pools, or comes down the stair from the other side, would see other surfaces.
- The lab handle loaded every detail. A visitor's page may hold fewer refracting surfaces at first, which does not change the gate's logic.
- One on/off/on run per stop. Frame medians move in vsync steps of about 16 ms, so the CPU submit column is the finer measure.

## 8. What I need back

1. B7a, B7b, both or neither.
2. The revision that carries C1, and B8 if it is a go. I am watching `main` and will measure without Sirui relaying.
