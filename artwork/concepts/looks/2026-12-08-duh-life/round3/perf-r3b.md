# Duh's trips at 390px with the CPU slowed 4x (r3b)

Headless Chromium at 60 Hz, device pixel ratio 1; 3 rounds. The page's frame intervals while each trip runs (requestAnimationFrame; for the entrance, only the frames while it comes in), and duh's own dearest frame with where that time went. The machine is shared with other builders' browsers: a long frame can be the host's; duh's own share is the column that is duh's.

| look      | case               | trip     | longest frame ms (each round) | mean frame ms | frames over 33.4 ms (each round) | duh's own dearest frame ms (where), worst round |
| --------- | ------------------ | -------- | ----------------------------- | ------------- | -------------------------------- | ----------------------------------------------- |
| realistic | studio roll        | roll     | 50 / 16.8 / 16.8              | 17.28         | 2 / 0 / 0                        | 22.3 (draw 20.1)                                |
| realistic | studio jog         | jog      | 33.4 / 16.8 / 16.8            | 16.82         | 0 / 0 / 0                        | 4.1 (pose 1.2, draw 1.7)                        |
| realistic | studio hop         | hop      | 33.4 / 16.8 / 33.3            | 16.83         | 0 / 0 / 0                        | 7.4 (draw 5.7)                                  |
| realistic | cover on /blog/    | jog      | 66.6 / 16.8 / 16.8            | 16.81         | 1 / 0 / 0                        | 4.3 (draw 2.3)                                  |
| realistic | entrance on a post | entrance | 150 / 200 / 333.3             | 62.69         | 4 / 5 / 4                        | 2.7 (draw 1.4)                                  |
| pencil    | studio roll        | roll     | 16.8 / 33.4 / 16.8            | 16.74         | 0 / 1 / 0                        | 10.7 (life 7.6, draw 1.9)                       |
| pencil    | studio jog         | jog      | 16.8 / 16.8 / 16.8            | 16.67         | 0 / 0 / 0                        | 4.8 (life 1.2, draw 2.2)                        |
| pencil    | studio hop         | hop      | 33.3 / 33.3 / 33.3            | 16.83         | 0 / 0 / 0                        | 4.9 (draw 2.4)                                  |
| pencil    | cover on /blog/    | jog      | 33.4 / 33.3 / 33.4            | 16.99         | 0 / 0 / 0                        | 4.6 (draw 1.9)                                  |
| pencil    | entrance on a post | entrance | 233.4 / 183.3 / 149.9         | 55.92         | 3 / 4 / 6                        | 2.3 (draw 1.4)                                  |
