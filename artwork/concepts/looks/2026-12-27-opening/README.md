# The switch stays put

The 2D and 3D buttons were arriving before the portrait. With an empty column below, the browser centred them. On one cold visit the heading appeared 380 px down the page, moved to 228 as the portrait arrived, then to 153 when the two slips came in. The text opposite moved down 9 px. A visitor reaching for 3D could land on the portrait instead.

On desktop the heading now starts at the top of the column and the desk reserves 35 rem as a minimum. Text can still make it taller. The record gets the full width of the column before the desk script runs. A trial across seven looks and fifteen widths from 390 to 2240 px changed none of the measured final boxes.

## The first three seconds

Cold Chromium visits to the production build at 1440 × 1000 over local HTTP/2 with gzip, 10 Mbit/s down, 40 ms latency, CPU slowed fourfold. One pair per look. The two shift columns include the whole page. First paint can be just the page colour. First contentful paint (FCP) is the first text or image. The last two columns count 100 ms samples, including time zero, in the new build.

| Look          | Earlier shift | Current shift | Paint (ms) | FCP (ms) | Unseen | Nearly flat |
| ------------- | ------------: | ------------: | ---------: | -------: | -----: | ----------: |
| Photoreal     |        0.0436 |        0.0001 |       1024 |     1024 |     11 |           0 |
| Cosmic cel    |        0.0484 |        0.0038 |        456 |     1160 |      5 |           0 |
| Field notes   |        0.0437 |        0.0006 |        464 |     1000 |      5 |           0 |
| Graphite noir |        0.0230 |        0.0001 |       1024 |     1024 |     11 |           0 |
| Brushwork     |        0.0405 |        0.0001 |        992 |      992 |     10 |           0 |
| Thermal print |        0.0405 |        0.0001 |        944 |      944 |     10 |           0 |
| Silkscreen    |        0.0247 |        0.0134 |        460 |     1108 |      5 |           7 |

![Seven looks on the previous build in 300 ms steps. The header and controls are still moving while the portrait arrives.](previous.webp)

![The same visits with room for the desk reserved from the first chunk of HTML.](opening.webp)

The December 24 tally grouped two different things. A tick before the first capture tells us nothing about the screen. A captured frame with 99.5% of the sample near one colour might be empty paper. A gradient can clear that test while there is still nothing to read. The probe now keeps the response, first paint, first sampled picture with detail and first contentful paint separate. The filmstrips show every third tick.

## What a page downloads

The Build Week story now brings its own sheet. Removing its rules from the common sheet saves 12,113 bytes of CSS, 1,704 bytes gzipped, on other pages. Build Week itself adds one request and 791 compressed bytes. The extracted rules exactly match the old block. The seven routes, each at 390 and 1280 px in light and dark with scripts off, matched in geometry, type and colour across 2,980 elements.

Two alternating rounds on Home, a post, the blog, publications, CV, DesignWeaver and Build Week isolated the stylesheet split before the desk change. The six general routes had median FCP of 1,048 ms before and 1,132 ms after. Build Week went from 1,192 and 1,140 ms to 816 and 1,052 ms. These small samples support the download saving. They leave the timing question open.

The separate preview checks covered Home, Build Week and the roadmap at the four standard widths. The switch test assembles a heading without a portrait to repeat the first chunk even on a fast connection. Check a real phone under load and the paper before the first text in each look next.

Local captures, traces, scripts and alternating runs are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-opening/`.
