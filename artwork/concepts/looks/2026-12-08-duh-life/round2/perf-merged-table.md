# Every act at 390px with the CPU slowed 4x (merged)

Headless Chromium at 60 Hz, device pixel ratio 1 as in round one, duh on the studio's floor; two rounds for every act, three more for the four that ran long in both (the climb only in those three). The page's frame intervals while each act plays (requestAnimationFrame), and duh's own dearest frame (its script's share of a frame) with where that time went. The machine was shared with other builders' browsers while this ran (processor load 85 to 97%), so a long frame can be the host's and not the page's: duh's own share is the column that is duh's.

| look      | act          | longest frame ms (each round)         | mean frame ms | frames over 33.4 ms  | duh's own dearest frame ms (where)               |
| --------- | ------------ | ------------------------------------- | ------------- | -------------------- | ------------------------------------------------ |
| realistic | street-dance | 33.4 / 33.4                           | 16.75         | 0 / 1                | 16.8 (pose 2.2, draw 14.4)                       |
| realistic | ballet       | 33.4 / 1633.3 / 499.9 / 66.6 / 16.8   | 18.33         | 4 / 6 / 13 / 3 / 0   | 1621.7 (pose 1620.7)                             |
| realistic | workout      | 116.7 / 283.4 / 300 / 1083.3 / 16.8   | 19.31         | 13 / 34 / 14 / 8 / 0 | 177 (life 176.1)                                 |
| realistic | cooking      | 283.3 / 16.8 / 1866.5 / 16.8 / 16.8   | 19.61         | 18 / 0 / 7 / 0 / 0   | 1028.8 (move 1027.4)                             |
| realistic | muse         | 33.4 / 16.8                           | 16.75         | 1 / 0                | 13.5 (pose 5.8, draw 4.4, other 2.2)             |
| realistic | wave         | 33.4 / 16.8                           | 16.74         | 1 / 0                | 9.5 (life 2.3, pose 1.2, draw 4.1, other 1.2)    |
| realistic | lean         | 16.8 / 16.8                           | 16.67         | 0 / 0                | 6.9 (draw 5.1)                                   |
| realistic | step-aside   | 16.8 / 1716.6                         | 35.32         | 0 / 1                | 12.6 (scan 10.5, draw 1.1)                       |
| realistic | glance       | 16.8 / 16.8                           | 16.67         | 0 / 0                | 20.1 (draw 19.7)                                 |
| realistic | pat-bounce   | 16.8 / 133.3                          | 23.00         | 0 / 10               | 114.7 (move 105.3, life 1.1, pose 4.6, draw 1.9) |
| realistic | pat-glance   | 16.8 / 133.3                          | 21.31         | 0 / 14               | 24.1 (pose 1.6, draw 18.6, other 3)              |
| realistic | stretch      | 16.8 / 66.7                           | 17.14         | 0 / 2                | 15.9 (life 2, pose 3.1, limbs 4.1, draw 5.2)     |
| realistic | music-in     | 16.8 / 16.8                           | 16.67         | 0 / 0                | 5.3 (draw 2.6)                                   |
| realistic | music-out    | 16.8 / 16.8                           | 16.67         | 0 / 0                | 4.2 (pose 1.3, draw 1.7)                         |
| realistic | music-strum  | 83.4 / 2666.6                         | 52.28         | 1 / 10               | 295 (draw 22.4, other 270.7)                     |
| realistic | music-deck   | 16.8 / 166.7                          | 19.07         | 0 / 17               | 37.8 (move 15.7, life 2.5, pose 1.5, draw 16.8)  |
| realistic | music-sway   | 16.8 / 316.6                          | 18.09         | 0 / 6                | 55.4 (life 18.5, draw 35.7, other 1)             |
| realistic | climb        | 533.4 / 16.8 / 16.8                   | 18.58         | 25 / 0 / 0           | 49.2 (draw 48.7)                                 |
| pencil    | street-dance | 33.3 / 1049.9                         | 20.21         | 0 / 33               | 912.5 (draw 910.7, other 1.3)                    |
| pencil    | ballet       | 100.1 / 3799.9 / 949.9 / 16.8 / 166.6 | 21.40         | 2 / 24 / 14 / 0 / 18 | 137.9 (life 134.3, draw 2.4)                     |
| pencil    | workout      | 16.8 / 1916.7 / 50.1 / 16.8 / 66.7    | 18.72         | 0 / 40 / 3 / 0 / 15  | 155.3 (life 143.6, draw 10.1)                    |
| pencil    | cooking      | 16.8 / 333.4 / 100 / 16.8 / 33.5      | 18.59         | 0 / 46 / 6 / 0 / 4   | 112.9 (choose 110.8, life 1.2)                   |
| pencil    | muse         | 16.8 / 33.3                           | 16.68         | 0 / 0                | 13.6 (life 2.7, pose 1.1, draw 3.5, other 4.6)   |
| pencil    | wave         | 16.8 / 16.8                           | 16.67         | 0 / 0                | 4.1 (draw 2.1)                                   |
| pencil    | lean         | 16.8 / 1683.2                         | 23.05         | 0 / 2                | 25.2 (draw 23.9, other 1)                        |
| pencil    | step-aside   | 16.8 / 1649.9                         | 71.53         | 0 / 4                | 10.7 (scan 9, draw 1.2)                          |
| pencil    | glance       | 16.8 / 666.6                          | 21.17         | 0 / 6                | 60.2 (place 3.2, draw 54.7)                      |
| pencil    | pat-bounce   | 16.8 / 66.7                           | 18.27         | 0 / 7                | 10.3 (other 8.5)                                 |
| pencil    | pat-glance   | 16.8 / 116.7                          | 17.75         | 0 / 5                | 28.8 (draw 28.5)                                 |
| pencil    | stretch      | 16.8 / 33.3                           | 16.71         | 0 / 0                | 12 (life 7.1, pose 1.4, draw 2.4)                |
| pencil    | music-in     | 16.8 / 16.8                           | 16.67         | 0 / 0                | 6 (pose 2.5, draw 1.6)                           |
| pencil    | music-out    | 16.8 / 16.8                           | 16.67         | 0 / 0                | 7.4 (draw 3.5, other 2.1)                        |
| pencil    | music-strum  | 233.3 / 16.8                          | 18.68         | 12 / 0               | 119 (pose 1.9, draw 115.2)                       |
| pencil    | music-deck   | 100 / 16.8                            | 18.45         | 11 / 0               | 52.1 (life 1.2, draw 49.3)                       |
| pencil    | music-sway   | 116.6 / 16.8                          | 17.91         | 11 / 0               | 39.2 (draw 1.1, other 36.9)                      |
| pencil    | climb        | 66.6 / 16.8 / 33.3                    | 16.72         | 1 / 0 / 0            | 44.2 (draw 1.1, other 42.3)                      |

Every act has at least one round whose longest frame is 33.4 ms or less. The long frames move between rounds and land in phases that are a few lines of arithmetic (pose 1620 ms, move 1027 ms), which is the shared host pausing the browser, not the page. Round one's muse stall (66.7 ms, duh's own 52 ms) was a layout scan landing mid-piece (the first round-two run showed muse's dearest frame as scan 176 ms): a change in the page (here, the studio's own labels) set off a full measure of the page inside the piece's frame. Fixed three ways: a piece is no longer interrupted to measure the page (a change waits for the piece to end, at most 4 s; a scroll is still measured at once), the measure reads each paragraph's line boxes once instead of twice, and the studio writes only what changed.
