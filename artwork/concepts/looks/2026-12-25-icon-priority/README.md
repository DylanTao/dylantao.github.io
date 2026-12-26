# Will the page appear sooner if its icons wait?

December 25, 2026 · Y15 · [Previous head comparison](../2026-12-25-first-paint/README.md)

The three icon stylesheets use preloads. Their links come before the reading styles. In the previous comparison, `site-icons.css` finished before `finishes.css` on all 40 visits with the current head order. A pilot there tried a lower priority together with a move of the transition script. This test isolates the priority.

## Keep the current priority

The first text or image arrived later in 29 of [48 pairs](visits.csv), earlier in 18 and at the same time in one. Publications came later in all eight pairs and Home in seven. The article improved in six. This sample gives us little reason to lower priority across the site.

![Paired changes in time to first content at 390 and 1280 pixels. Most dots for Home and Publications lie to the right of zero, indicating delays.](delays.svg)

|   Width | Pairs | First paint | First contentful paint | Content earlier |
| ------: | ----: | ----------: | ---------------------: | --------------: |
|  390 px |    24 |       −4 ms |                 +18 ms |               9 |
| 1280 px |    24 |       −2 ms |                 +28 ms |               9 |

Chromium lowered all three requests from `VeryHigh` to `High`. In all 96 visits `site-icons.css` still finished before `finishes.css`. The median paired change in completion time for both `main.css` and `finishes.css` was zero across the two widths. All three icon stylesheets finished downloading before first content on every visit. The solid icon font finished after first content on the 16 visits per version that requested it.

No page overflowed horizontally. The median paired difference in layout shifts was zero. The small sample and shared desktop make the timings approximate. A server that schedules requests differently could give a different result.

## What changed

The [measurement script](measure.cjs) adds `fetchpriority="low"` to the three preload links for `site-icons.css`, `academicons.min.css` and `scholar-icons.css`. It checks that removing the three attributes reproduces the original HTML exactly. The two versions use the same URL on a local HTTP/2 server with gzip. Nothing in the live site changes for the test.

The question is whether the first text or image appears sooner at both widths. The browser calls this first contentful paint. First paint can be just a background. For the icons, the script checks the request priorities that Chromium actually assigned, when each response ended and whether each stylesheet applied. This is only a timing check. It cannot show when someone first recognises the shape of an icon.

One Windows desktop ran Chromium 145.0.7632.6 with its CPU throttled to one third speed, 40 ms of latency, 10 Mbit/s down and 5 Mbit/s up. Each visit used a fresh browser context at 1× scale and an 800 px viewport height. The page opened in Photoreal at noon, with motion allowed and Analytics blocked. Each pair loaded the two versions back to back. The order alternated between rounds for each page and width. The narrow window tests the layout on the same machine. A phone still needs its own check.

## Repeating the comparison

Use a production Jekyll build with base URL `/al-folio`. Copy its output to `.jekyll-cache/icon-visit/al-folio/` under the repo root. The files here live on `work/icon-priority-1225`, based on `fd6ecf4ae`. The server requires an index file at its root as well. Run from the repository root with Playwright, Chromium and OpenSSL installed.

```powershell
$proof = "artwork/concepts/looks/2026-12-25-icon-priority"
$cache = ".jekyll-cache/visual-qa/icon-priority"
Copy-Item .jekyll-cache/icon-visit/al-folio/index.html .jekyll-cache/icon-visit/index.html
$env:VISUAL_PORT = "4274"
$env:REPS = "4"
$env:TAG = "repeat"
node "$proof/measure.cjs" --check
node "$proof/measure.cjs"
node "$proof/report.cjs" "$cache/repeat.csv" "$cache/repeat.svg"
```

Use a new tag for each run. The [report](report.cjs) also runs without arguments against the recorded pairs. It reports the median of differences within pairs. A negative number means the lower priority brought that event forward. In the CSV the three priorities follow the order above. The shifts column adds layout shifts without recent input until 300 ms after fonts were ready following first content. A zero in the solid font column means no completed request was observed in that interval.

If the browser probe stops before launching because the server fell back to plain HTTP, check that OpenSSL can find its configuration. On this PC I set `$env:OPENSSL_CONF = "C:/Program Files/Git/usr/ssl/openssl.cnf"` for the local server.
