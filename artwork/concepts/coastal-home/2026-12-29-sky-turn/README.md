# Looking up from the cove

December 29, PC. When the camera follows a gull, the sea can leave the screen entirely. The renderer used to draw a second view of the house into the water on every one of those frames.

![The cove, birds overhead and the first low view on the return.](turn.webp)

The new check uses the actual wave texture to bound the highest crest. A perspective view from above that height can skip the reflection if all four corner rays point up. A changing surface with no reliable upper bound keeps the reflection. This includes the experimental FFT water. The first view back toward the sea draws a fresh reflection.

## The same turn three times

On a GeForce RTX 3080 Ti, the [15-frame turn](comparison.csv) ran with the reflection forced on, with the check, then with it forced on again. Only the test page overrides the decision. Each pass counts the draws and triangles submitted to the 384 × 384 reflection target. The primary camera still draws normally.

The first repeat caught extra geometry arriving partway through the second control. That run failed the draw-count check. The test now waits for all 11 exterior detail files listed in the manifest and an empty loading queue. The next run reproduced the table, including the difference on the first frame.

- In frames 3 through 11 the check saved nine passes, 98 draw calls and 2,168,567 submitted triangles across the turn. Frame 12 refreshed immediately.
- The nine sampled frames matched the second control pixel for pixel. The first control differed only at frame 0, by a mean absolute 0.23 per RGB channel on a scale of 255. Use the PNGs for comparison. The WebP above is a reduced contact sheet.
- These are draw counts for one camera movement. They cannot predict frame time on a phone or the delay on first entering Walk.

Run from the site root against the Docker site on port 8080. The [camera test](sky.cjs) instruments the local source in Playwright. [Comparison](compare.py) reads the three sets of PNGs and the per-frame counts. Python needs Pillow.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-sky-turn"
node "$study/sky.cjs" repeat
python "$study/compare.py" .jekyll-cache/visual-qa/sky-turn/repeat
node --test test/coastal-sky-cull.test.mjs
```
