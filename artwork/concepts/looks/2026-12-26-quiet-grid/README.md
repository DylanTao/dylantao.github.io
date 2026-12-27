# Five fewer requests

Why did a page of writing ask for a library that arranges pictures? On December 26 I followed the request back to the site’s shared script list. The Crafts page already arranges cards with CSS. The old Masonry code tried to find a grid after downloading three scripts. I could find no matching grid on any of the 118 HTML pages in a production build.

![Home, Crafts and Publications. Each earlier screen on the left is paired with the same view after changing the script list.](pairs.webp)

The site now sends the Masonry group only when the rendered body contains `grid-item` or an author requests a dynamic grid with `masonry: true`. The site switch still takes precedence. A test render with the old tiles loaded all three scripts. Turning the site switch off suppressed all three even with both opt-ins.

Zoom needed a different test. A bibliography can add pictures to a page whose source never mentions an image. I checked the rendered body for `data-zoomable` and kept the image plugin for every page with `images` options. That protects the two Spotlight galleries as well as future comparison sliders. The plugin also sends its zoom pair on those two galleries.

## What crossed the wire

| Production pages                            | Scripts removed on each first visit                              | Decoded JavaScript saved | Gzip estimate |
| ------------------------------------------- | ---------------------------------------------------------------- | -----------------------: | ------------: |
| 102 including Crafts, CV and the blog index | Masonry, imagesLoaded, the grid setup, Medium Zoom and its setup |             39,954 bytes |  12,745 bytes |
| 8 including Home and Publications           | The first three                                                  |             29,974 bytes |   9,383 bytes |
| 8 outside the shared include                | None                                                             |                  0 bytes |       0 bytes |

I fetched the five files at the URLs observed in Chromium and compressed each response body locally at gzip level 6. The totals describe a fresh visit. A returning reader may already have copies in cache.

## What stayed

All 16 zoom targets on six pages survived. Both Spotlight galleries kept their scripts. I checked the other script URLs and the order of headings, cards, figures, controls and images across all 118 pairs. No pixel in the three 1440 × 1000 pairs above changed by more than eight levels in any channel. On Publications I opened a preview, waited for it to finish enlarging and closed it with Escape. Sending Escape during the opening transition had left the old overlay open.

## Largest paint

An initial visit while the production build was running gave a noisy result for CV. I repeated the comparison after the build finished. I alternated the order of the two production documents across six pairs per page, each in a fresh Chromium context at 1440 × 1000 with reduced motion. Playwright served the two HTML snapshots, routed their assets to the same local site, allowed jsDelivr and blocked other external traffic. These are lab measurements only. All 60 visits fetched the expected libraries successfully.

| Page           | Earlier median LCP (ms) | Later median LCP (ms) |
| -------------- | ----------------------: | --------------------: |
| Home           |                     242 |                   250 |
| Crafts         |                     196 |                   194 |
| CV             |                     218 |                   226 |
| AI             |                     152 |                   152 |
| Portfolio post |                     216 |                   210 |

Every pair of ranges overlapped. The homepage alone spanned 176–348 ms before and 232–752 ms afterwards. There is no consistent paint improvement in this sample. I kept the change for the smaller download and fewer external dependencies.

## The first Escape

While checking the smaller script list, I found the first preview on Publications had no keyboard stop. A click followed quickly by Escape left it enlarged twice in succession. I could close it after the transition, so I checked the sequence of events. The library sends one event when a picture starts opening and another when it finishes. It ignores a request to close in between.

![The first preview before and after reaching it with Tab. The second view has the focus ring around the figure.](focus.webp)

I kept the original picture and the zoom control. The page now gives each attached picture a keyboard stop and remembers an early Escape until the second event. Enter or Space enlarges the picture. Dismissing it with a key brings focus back. Existing picture links keep their own stop, and images without a working zoom library stay plain.

![The same paper on a narrow screen, first in the list and then enlarged.](phone.webp)

I checked the installed plugin with its real library and two viewport widths, 1440 and 390 px. I opened the first picture by keyboard, dismissed it during and after the transition, opened it again, tapped it on the phone layout and repeated the key sequence with a linked picture in the portfolio essay. The CI check holds the transition open until the early key press, so it can exercise that case without depending on a network or the speed of the machine.

The timing table above compares the script lists before this keyboard change. The keyboard handler comes inline on the six production pages with zoom targets. At gzip level 6 it added 767 bytes to the home document and 752 to Publications. The focus ring added 23 bytes to the shared sheet. No extra requests.

## Evidence

On `main`, following `c341f4e5c`. The script checks are in `test/visual/sitewide.spec.js`. The six-route checkpoint covers four widths in both themes. The originals, development visits, production comparisons, the four Liquid cases, response sizes and browser scripts stay on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-quiet-grid/`. The first development comparison overlapped a local rebuild. Two posts still served the earlier tags. I repeated the whole visit after both switched over.
