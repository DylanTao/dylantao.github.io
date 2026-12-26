# When can the browser ask for the theme?

December 25, 2026 · Y15 · [Previous stylesheet comparison](../2026-12-25-finish-transfer/README.md)

During a cold visit to Crafts the browser requested `theme.js` only after the large shared stylesheet finished. A small script that prepares page transitions stood between those two requests. It had to wait for the preceding styles. The CV stylesheet sat behind it as well.

[The change](../../../../_includes/head.liquid) brings the two existing resource tags above the transition script. It preserves the stylesheet order. The theme still takes effect after both code highlighting links exist. Cards still register their transitions in the head. No new preloads, font files or requests.

## What changed in the opening

Each cell below is the median in milliseconds over four visits to one route at one width. The first number uses the previous head and the second the grouped requests. The first paint can be just a background. First contentful paint requires text or an image.

| Width | Route        | Theme request | First paint | First contentful paint |
| ----: | ------------ | ------------: | ----------: | ---------------------: |
|  1280 | Crafts       | 372.5 → 104.5 |   534 → 444 |              920 → 756 |
|  1280 | Publications |     373 → 119 |   560 → 490 |            1024 → 1002 |
|  1280 | CV           |   306 → 114.5 |   500 → 406 |             1206 → 936 |
|  1280 | Blog         |  307.5 → 98.5 |   500 → 402 |              772 → 762 |
|  1280 | Article      |   299.5 → 113 |   466 → 392 |              830 → 780 |
|   390 | Crafts       |   344.5 → 109 |   792 → 450 |             1108 → 806 |
|   390 | Publications | 340.5 → 111.5 |   508 → 450 |             950 → 1154 |
|   390 | CV           | 312.5 → 107.5 |   674 → 408 |              914 → 972 |
|   390 | Blog         | 301.5 → 112.5 |   468 → 428 |              744 → 790 |
|   390 | Article      |     311 → 115 |   536 → 406 |              978 → 842 |

Across [40 pairs](visits.csv), the theme request began earlier in all 40, by a median of 205 ms. First paint came earlier in 38, by a median of 82 ms across all pairs. First contentful paint came earlier in 28, by a median of 78 ms across all pairs. The upright Inter file arrived earlier in 24, by a median of 83 ms across all pairs.

**Keep the request order. Recheck narrow layouts.** The theme request no longer depends on the previous download finishing. First contentful paint varied substantially and the 390 px medians for Publications, CV and Blog were later. On the narrow Publications page the median sum of observed layout shifts fell from 0.3766 to 0.0453, but the run lengths varied. Measure the shifts separately before drawing a conclusion. A desktop at 390 pixels cannot settle what happens on a phone.

## How to repeat

Use the production Jekyll build of `d1d166710` at base URL `/al-folio` in `.jekyll-cache/paint-visit/al-folio/`. The [probe](visit.cjs) uses the repository’s pages-like server and tests the two tag positions against the same compiled HTML. Copy the build’s index file to the parent folder to satisfy the server root check. Run from the repository root. Check that the log reports HTTP/2. Separate runs on plain HTTP are not comparable.

```powershell
$job = "artwork/concepts/looks/2026-12-25-first-paint"
$env:VARIANTS = "base,group"
$env:REPS = "4"
$env:ROUTES = "projects,cv,publications,blog,post"
$env:VISUAL_PORT = "4237"
$env:WIDTH = "1280"
$env:TAG = "desktop"
node "$job/visit.cjs"
$env:WIDTH = "390"
$env:TAG = "mobile"
node "$job/visit.cjs"
node "$job/show.cjs"
```

Windows desktop, Chromium 145, 800 px tall, 1× scale, HTTP/2 with gzip. The CPU ran at one third speed with 40 ms network latency, 10 Mbit/s down and 5 Mbit/s up. Each visit used a fresh browser context with Analytics blocked, one browser process per width and alternating order within pairs. The real host was shared. No outliers were removed. The times come from the browser timeline. `inter`, `icons` and `css` record completion of Inter Latin, site-icons.css and finishes.css. `cls` sums the observed layout shifts without recent input through 300 ms after fonts were ready following first content. It is a diagnostic over that interval. The alternate `move` and `low` positions in the script belong to a short pilot. They were excluded from the paired test.

The [second check](show.cjs) compares light and dark screens at the same two widths with reduced motion. It reuses the compared documents on port 4240. The full captures and generated HTML stay under `.jekyll-cache/visual-qa/paint/` while working.

[All 20 pairs](parity.json) matched pixel for pixel at rest and had the same heading and document heights. Seven of eight theme and navigation checks passed on the first run. The Back direction marker was missing on the laptop once. It appeared on isolated reruns of both versions.

A separate six-pair repeat on Publications at 390 px (the repeat rows in the CSV) moved median first paint from 526 to 452 ms. First contentful paint went from 908 to 888 ms, reversing the direction of the earlier sample. In a separate diagnostic both versions showed a shift when the Scholar Lens card left the initial viewport. Check the initial visibility of the card and space for the paper preview next.
