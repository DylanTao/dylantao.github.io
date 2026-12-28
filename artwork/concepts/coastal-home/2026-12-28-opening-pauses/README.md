# The first draw of the cut faces

December 28, Windows. Opening Whole home cuts away the roof. Could the renderer start the program for the faces left by that cut while the house downloads?

![The opened house on Intel UHD after the early link trial](home.webp)

I tried that change on a private copy of the page. On Intel the program linked early and the wait at the first query fell from 334 ms to 21 and 13 ms. The interruption a visitor would see lasted at least as long. I left the live opening alone.

| Device    | When the program started | Longest gap between frames (ms) | Longest render during opening (ms) |
| --------- | ------------------------ | ------------------------------- | ---------------------------------- |
| RTX       | On demand                | 131, 124                        | 88, 72                             |
| RTX       | Early                    | 163, 132                        | 81, 81                             |
| Intel UHD | On demand                | 1,603                           | 1,135                              |
| Intel UHD | Early                    | 1,632, 6,102                    | 1,456, 909                         |

[Seven visits](pairs.csv) use fresh Chromium sessions, the same room and a fixed visit time. All times are milliseconds. Selection, settling, link and first use are offsets from the start of the visit. The remaining columns are durations. These are individual runs with considerable variation.

Two separate traces suggest why counting shader time alone misses part of the wait. One includes 1,039 ms in Chromium's raster finish inside a 1,495 ms frame gap. Another visit recorded 7,975 ms between frames outside the scene's render call. A further trace lost WebGL twice before it finished. Neither the slow frames nor the losses identify a single cause. Keep the traces and replay scripts locally with this study. The next useful comparison is a frame trace on a second integrated device.
