# What returns with the reader

December 24, 2026 · Repeat visits

## The question

Does an immediate second visit pay for the page again? A new service worker would need a way to retire old copies after a deploy. First measure what the ordinary HTTP cache already does.

## The readings

Medians of three pairs per route. Bytes include the HTML navigation. Resource counts exclude it. Paint is first contentful paint in milliseconds. [Every pair](visits.csv) includes the load event as well.

| Page                   | First bytes | Repeat bytes | Repeat hits / resources | First paint (ms) | Repeat paint (ms) |
| ---------------------- | ----------: | -----------: | ----------------------: | ---------------: | ----------------: |
| Home                   |   1,354,312 |            0 |               131 / 131 |              656 |               356 |
| Blog index             |     819,202 |            0 |               106 / 106 |              504 |               148 |
| Publications           |     897,654 |            0 |               117 / 117 |              652 |               256 |
| CV                     |     553,751 |            0 |               100 / 100 |            2,384 |             2,264 |
| Blog post              |     609,482 |            0 |               106 / 106 |              476 |               164 |
| Project (DesignWeaver) |     781,406 |            0 |               107 / 107 |              648 |               272 |

## What I would keep

Keep the ordinary cache for now. In these immediate returns the browser reused the page and its same-origin resources. The CV is a useful counterexample to judging speed by bytes alone. Even with an empty transfer column, it took time to paint. The run cannot isolate the effect of third-party failures or main-thread work on that wait.

The measurement stops inside the ten-minute freshness window. It says nothing about a return tomorrow, cache eviction, offline reading or a deploy between visits. A useful follow-up is a visit after expiry and one across a release, with separate counts for unchanged files and files whose URLs changed. No service worker was added.

## Record

Branch `work/duh-1224` after `cc8fabb1d`. One fixed copy of the running Docker development build at `/tmp/_site`, stylesheet version `20261225065328`. The [local Pages model](../../../../bin/pages_like_server.cjs) supplies gzip, ETags and `Cache-Control: max-age=600`. A self-signed HTTP/2 pilot gave no resource hits on return, so the whole table uses the server's plain HTTP/1.1 mode. These are local estimates. The deployed build, HTTP/2, a real network and an active 3D scene could behave differently.

Chromium 145.0.7632.6 on Windows, 1440 × 1000, 10 Mbit/s down and 5 up with 40 ms latency, no CPU throttle. Hardware rendering and WebGL were disabled. External requests were denied, analytics URLs blocked, beacons suppressed and service workers blocked. No request routing was installed. The page had to return 200 with visible text and no same-origin HTTP errors.

Each pair starts a fresh browser context. Close the first tab after load plus 1.1 seconds and open the same URL in a new tab in that context. Use normal navigation both times. Sum Navigation Timing and same-origin Resource Timing `transferSize`, a browser estimate that includes a header allowance. Count a resource hit only when transfer is zero and the encoded body is non-empty. The repeat document's `deliveryType` appears separately in the CSV.

Run [measure.cjs](measure.cjs) from the site root with Node and a built-site directory as its argument. [table.cjs](table.cjs) reads the archived CSV by default or a new CSV passed on the command line. Originals were captured under `C:/dev/site-takeover-worktrees/duh-1224/.jekyll-cache/visual-qa/repeat/`.
