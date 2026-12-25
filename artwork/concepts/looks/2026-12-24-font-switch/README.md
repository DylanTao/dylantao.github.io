# Keep the title still when switching to Field notes

On a 390 × 1000 Chromium phone viewport, the [portfolio post](/blog/2026/build-your-portfolio-website/) title briefly occupied three lines before Newsreader rewrapped it to two. We held the real Latin font request for 180 ms on the local Docker site and measured the heading at `siteArtChange` and again after `document.fonts.ready`.

| Version                     | Newsreader ready at switch | Heading at switch | Heading after fonts settled |
| --------------------------- | -------------------------- | ----------------- | --------------------------- |
| Served baseline `0f140476f` | No                         | 105.05 px         | 70.03 px                    |
| Local module                | Yes                        | 70.03 px          | 70.03 px                    |

The same heights held in both the default test mode and with live transitions. All four runs finished without runtime errors. This checks a deliberate look switch on one phone layout. Cold page loads and slower requests beyond the 400 ms limit may still reflow.

Request Newsreader or Big Shoulders Display when the visitor chooses the corresponding look. Keep the old look until the face is ready or the wait expires. A newer choice cancels the pending switch, even if the visitor returns to the original look.

## Replay

Run [sample.cjs](sample.cjs) from the site root with the baseline served at `127.0.0.1:8080`. The `before` run uses that server's module. The `after` run overrides only `assets/js/site-media.mjs` from the working tree. Append `live` as a second argument for live transitions. The samples and final crops go to `.jekyll-cache/visual-qa/fonts/`.

```sh
node artwork/concepts/looks/2026-12-24-font-switch/sample.cjs before
node artwork/concepts/looks/2026-12-24-font-switch/sample.cjs after
node artwork/concepts/looks/2026-12-24-font-switch/sample.cjs before-live live
node artwork/concepts/looks/2026-12-24-font-switch/sample.cjs after-live live
```
