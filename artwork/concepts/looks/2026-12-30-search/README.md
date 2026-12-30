# No legs

I selected P3 and searched for “no legs”. On the left I landed at the gallery with P3 still selected. On the right the result goes straight to P42, even if I had opened it before and then picked a different chair. Searching for “chair prompts” still finds the whole gallery.

![Top, where the same query lands before and after the fix. Bottom, what appears if the search module cannot load.](search.webp)

The lower row shows what happened with the search script blocked. A click used to leave me on the page with no response. Now I can browse publications, crafts or the blog. If I choose to retry, a slow response opens search once. Escape cancels that request for focus. The retry test delays the second response by 1.8 seconds.

The longer test moves between papers and the roadmap with reduced motion. WebKit reported a skipped page transition and seven late sound requests. Opting into a transition only when motion is welcome avoids that capture. Optional sound downloads wait for the page to load and stop as the visitor leaves.

## Replay

Set `NODE_PATH` to the absolute path of `node_modules`. From the site root, run `node <folder>/search.cjs <work>/search-live` against port 8080. Capture `search-prior` against `86389c67c8` and run `python <folder>/compare.py <work>` to compare them. The interaction checks are in `test/visual/reading-effects.spec.js`.
