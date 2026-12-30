# When a download breaks

On a visit to the coast I lost every animal when the survey of the birds' landing spots failed. Back in the kitchen, a missing table and range hood could keep the chairs from getting their detail.

## The next visit

The failure used to count as a finished load at both the scene and animal level. The next visit waited for that same empty result. The loader now lets every species finish before retiring the decoder. It holds on to the good models and asks for the missing files when someone returns or presses N. Leaving the scene releases the models, even when the last one arrives late.

In the [browser check](../../../../test/visual/desk-scene.spec.js), I broke the wildlife script on arrival and sent an incomplete survey on the first visit outside. The old scene made one script request and stayed empty. The new one made a second when I went outside. Pressing N fetched just the missing survey and opened the rabbit view. The next press reached the second rabbit.

![The first brush rabbit after both failures](rabbit.png)

The [delivered model tests](../../../../test/wildlife-delivered-contact.test.mjs) also interrupt a pelican download. Either failure takes ten file requests in total, nine to begin with and one to recover. The successful visit has 28 animals, 56 skinned meshes and one redraw request from the animal loader. Leaving before the retry finishes yields no redraw and releases all eight geometries.

## The kitchen

Two failed pieces kept taking the first two places in the queue each frame. The scene now keeps their simpler models, gives the next pieces a turn, then goes idle. Under reduced motion, even a failed request has to wake the scheduler for that next turn.

| Kitchen view               | Fine models before | Fine models after |
| -------------------------- | -----------------: | ----------------: |
| All files available        |                  5 |                 5 |
| Table and hood unavailable |                  0 |                 3 |

The three that came through were the range, fridge and chair. [Request log](loads.json) and [driver](kitchen.mjs). Run `node artwork/concepts/coastal-home/2026-12-30-after-a-miss/kitchen.mjs` from the root. This uses the shipped kitchen at one fixed camera. The [smaller scheduler test](../../../../test/coastal-furniture.test.mjs) checks that it goes idle again.
