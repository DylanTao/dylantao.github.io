# What disappears when the picker closes?

![Clock before and after. Phone at noon, phone in the evening, then desktop at noon.](clock.webp)

Duh sometimes rests behind the time on a plain page. The first row shows the shadow through the old sheet. The second row uses the same paper tint with more coverage. The dial and its markers stay visible. Pictures, the coast and mixed backgrounds keep their existing glass rules.

For each capture we took another with only the companion hidden. The largest change in an 8-bit color channel dropped from 66 to 15 on the phone at noon, 8 to 2 in the evening and 73 to 16 on desktop at noon. [The measurements](observed.json) keep both the position and the difference for each pair.

## One preview first

We opened the picker on the blog in fresh Chromium contexts at 390 and 1440 pixels. Both requested the 23,944-byte Photoreal preview. Six other previews cost 149,926 bytes together. They still load quietly on an ordinary connection when the panel stays open. With Save-Data on, only the selected picture loads. Closing before the picture decodes also defers the others. Opening it again on an ordinary connection lets them load.

The six preview crops matched exactly across the two implementations. One whole-panel pair differed because the background moved. That led to the separate clock check above. When data is limited, a new choice may take a moment to arrive. The existing picture stays visible during the change and a failed image can be retried.

## Repeat

Use Node 24, Python with NumPy and Pillow, and the site preview on port 8080. From the site root, run the archived scripts by path. Put the old and new copies of `assets/js/site-media.mjs` under `before` and `after` in a new external scratch directory. Pass its absolute path to `compare.cjs` followed by `--out=run1`. It substitutes only that module, re-enables the cache and records response bytes and the two screenshots per visit.

For the glass check, run `glass.cjs` against the parent revision with `glass2` under the scratch directory as its absolute output path. Use `glass3` on the new revision. Wait for the served finishes stylesheet to change between runs. Run `plate.py` with the scratch directory to compare. Without an argument it checks the saved data. The slider, slow decode, retry and data preferences have Node coverage in `test/style-preview.test.mjs`. The browser interactions are in `test/visual/site-sound.spec.js`.
