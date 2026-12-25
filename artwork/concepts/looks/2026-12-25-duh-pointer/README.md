# Duh looks up before a pat

On `/projects/p/`, a mouse moving from one cheek to the other hardly turned the eyes. One event painted a fraction of a glance and then the canvas went to sleep. Moving the mouse on the other side of the page still woke it up.

![Two rows of Duh at rest, looking left, right, then up at the hand, and settling after it leaves. The second row shows the change in the eyes and the small smile.](eyes.png)

[Replay the measurement](sample.cjs) with `node artwork/concepts/looks/2026-12-25-duh-pointer/sample.cjs` from the site root and the Docker preview at `127.0.0.1:8080`. The two passes serve the companion modules from `0a4a323b0` and the current checkout respectively. The source and the drawing above are from `work/duh-1225`. Raw per-frame crops and measurements stay under `.jekyll-cache/visual-qa/duh-pointer/` in that worktree.

| Chromium at 1440 × 1000, Photoreal by day                                    |  Before |   After |
| ---------------------------------------------------------------------------- | ------: | ------: |
| Horizontal shift of the bright eye pixels between the left and right samples | 0.09 px | 6.71 px |
| Extra frames for ten remote mouse moves at 16 ms intervals                   |      10 |       0 |
| Change in the drawn body centre through all five samples                     |    0 px |    0 px |
| Extra layout scans                                                           |       0 |       0 |

One mouse sample per cheek, 22 CSS pixels either side of centre, then one 20 pixels above. Each had 350 ms to settle on Playwright's clock. The last frame is 620 ms after exit. These are measurements of this sequence on an emulated viewport. The two glances now take 16 and 18 frames to finish, and the renderer sleeps again. A touch, a pause, or reduced motion leaves out the preview. The smile marks the same area that accepts a head pat.

## Seven responses

On the page, a pointer resting beside Duh gives it room to answer. Directly over its body, the visitor can take hold without it stepping away. The quiet looks keep their distance, and the small answers still need room clear of the words.

| Look          | First answer with space                     | Pat       | Walk speed in CSS px/s |
| ------------- | ------------------------------------------- | --------- | ---------------------: |
| Photoreal     | Wave                                        | Bounce    |                     58 |
| Cosmic cel    | Quick wave                                  | Bounce    |                     68 |
| Field notes   | Lean closer                                 | Glance up |                     51 |
| Silkscreen    | Step aside                                  | Glance up |                     46 |
| Graphite noir | Glance                                      | Glance up |                     36 |
| Brushwork     | Slow lean                                   | Glance up |                     42 |
| Thermal print | Wave, then a longer rest between activities | Bounce    |                     63 |

Only Photoreal and Cosmic cel approach a pointer resting further away. Silkscreen takes up the guitar for _Five Inks at Noon_, in four at 90 bpm.
