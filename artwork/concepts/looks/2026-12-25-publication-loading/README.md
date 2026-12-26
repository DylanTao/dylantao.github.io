# Keep the first paper in place

December 25, 2026 · Y15 · [How the jump surfaced](../2026-12-25-first-paint/README.md)

On a phone, the paper list appears above the Google Scholar snapshot. The browser receives the snapshot first. In a trace at 390 × 800 it drew the card near the top, at 366 px, before the list pushed it down to 1,898 px and finally 3,333 px. In the same trace the teaser for _What Happened and Why?_ finished loading and moved its paper text down 102 px.

The [mobile grid](../../../../_sass/_publications.scss) now keeps the first row at least one small viewport tall until the browser reaches the next panel, which follows the paper list in the document. The snapshot stays below the fold while the paper list loads. The reservation then goes away, so filtering to zero results still brings the snapshot back into view.

The [bibliography template](../../../../_layouts/bib.liquid) used to look up two project images with an absolute URL against relative project paths. All five thumbnails ended up with `width="100%" height="auto"`. The template now supplies their [intrinsic sizes](../../../../_data/publication_preview_sizes.yml), including the two stills that precede playback. A [test](../../../../test/test_publication_previews.py) reads the five PNG headers. Across the fifteen generated WebP variants, integer rounding changes the reserved height by at most 0.21 px at the widest displayed image content width of 238 px.

## What changed

| Measurement                                     |  Before |    After |
| ----------------------------------------------- | ------: | -------: |
| Cold visits with any shift                      |  8 of 8 |   0 of 8 |
| Median sum of shift scores                      | 0.04533 |        0 |
| Largest sum                                     | 0.13408 |        0 |
| Top of first paper text, at rest                |  596 px |   596 px |
| Top of snapshot before the search input arrives |  366 px | 1,100 px |
| Top of snapshot with no matching papers         |  423 px |   423 px |

The early snapshot row comes from a separate check with the HTML cut immediately before the search input. Only one of the eight ordinary baseline visits caught the snapshot moving. All eight caught the preview jump.

[Recorded comparisons](measurements.json) include 16 identical screenshot pairs in Chromium 145 across Publications and the Home paper list, plus two identical mobile Publications pairs in WebKit 26. Each used light and dark settings with reduced motion. At 390 px we also checked the constellation, no matching results, blocked previews and a no-script visit. No horizontal overflow. With all preview requests deliberately failed, the snapshot position below the list differed by 36 px. The first title still landed at the same position in both failed-image runs.

## Repeat the comparison

Use the previous [production asset tree](../2026-12-25-first-paint/README.md) under `.jekyll-cache/paint-visit/al-folio/` and a Jekyll build of `433cdbc8b` at base URL `/al-folio` in `.jekyll-cache/preview-built/`. The [probe](check.cjs) uses that second build’s actual HTML and stylesheet. Its control restores the five old dimension attributes on Publications or the three on Home and serves the previous papers stylesheet. Both versions use the same theme order and remaining assets, including the Docker-generated WebPs. The Windows Jekyll build completed, but the local ImageMagick converter failed to generate WebPs.

Run from the checkout root. The first invocation alternates the order in eight pairs of fresh Chromium contexts with 40 ms latency, 10 Mbit/s down, 5 Mbit/s up, 3× CPU slowdown and HTTP/2. It sums each observed shift without recent input through 600 ms after load and font readiness. This is a short desktop emulation of a cold visit. Real phone behavior and longer sessions remain unmeasured.

```powershell
$env:VISUAL_PORT = "4237"
$probe = "artwork/concepts/looks/2026-12-25-publication-loading/check.cjs"
node $probe
node $probe --parity
node $probe --parity --home
node $probe --parity --webkit
node $probe --edges
```
