# Reading the year and the shore

If you remember when a paper came out, the year should be easy to spot. On [Publications](https://dylantao.github.io/publications/) all four years were lighter than the labels beneath them. They measured 2.47 to 1 against the page. Removing the extra transparency helped the years, the workshop labels, the small credit under Google Scholar and the map credit under the La Jolla model.

| Before                                                                    | After                                                                                         |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ![A faint 2026 above the first paper](year-before.png)                    | ![The same year in the ink used for the other dates](year-after.png)                          |
| ![The copyright and Back to top against the moving sea](coast-before.png) | ![The water lightens just under the words, and Back to top has an underline](coast-after.png) |

The shore gave me two different readings. The page audit hides text and its shadow to sample the color behind the letters. That left the credit against blue water at about 2.2 to 1 at noon. The coast has its own test that keeps the glow and samples the two pixels around each stroke. I kept the glow and spread a little of its color under the words. This leaves the reflections visible right down to the edge. In the second test the lowest median across the four times of day was 8.4 to 1, in the afternoon.

In the same pass I made the links to papers, the playback controls and the links in the CV easier to tap. The names in the advisor list have their own rows on a phone, so each can have a 44-pixel target too. Links inside sentences keep the spacing of the text around them.

At 390 pixels wide the audit initially counted 53 targets under 44 pixels on the CV, 30 on Publications and 23 on Home. The second pass found none on those pages. It still flagged two pairs of links close together in sentences, one in the Scholar credit and one in the note about rebuilding the site.

These are local Chromium crops at 390 × 1000 from `work/routes-1224`. The page measurements come from `bin/lab_audit.cjs` at noon with touch enabled. The coast readings use `test/visual/footer-coast.spec.js` on the same emulated phone. The originals are under `.jekyll-cache/visual-qa/a15/` in the local worktree.
