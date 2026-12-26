# Which pages need these styles?

On December 25, 2026, I followed the [cold-load check](../2026-12-24-page-type/README.md) by measuring how much CSS a first visit to a paper needs. A reader of DesignWeaver used to receive the CV print styles, the activity charts, the light transport lab and the roadmap filters. These four components now share a small stylesheet. The larger shared sheet has the same URL across the site.

| Styles loaded     | Compressed Sass output, bytes | Gzip level 8, bytes |
| ----------------- | ----------------------------: | ------------------: |
| Previous finishes |                       368,272 |              57,671 |
| Current finishes  |                       331,938 |              51,057 |
| Page tools        |                        36,334 |               7,211 |

For the two papers, home and most other pages, this removes 6,614 gzip bytes with the same request count. A first visit to the CV, Build Rhythm, Light Paths or roadmap adds one request and 597 gzip bytes. Each file was compressed separately. The figures exclude source map comments, request headers and the rest of the page. How much sooner a reader sees the first line remains open.

## The larger cut I dropped

Adding the graphics lab and the build diary to the separate file saved 9,559 gzip bytes on the paper pages. It also put their headings before the shared reading rules. The lab heading's line height grew from 28.08 to 30.24 pixels on desktop. Each diary phase heading went from 27 to 30.24 pixels. I left both components where they were. The blog grid also stays after the glass card rules it overrides.

## Comparing the same screen twice

I switched the styles on the same document in Chromium on the Windows desktop. The [probe](parity.cjs) checks 13 pages at 1440 × 1000 in light mode and 390 × 1000 in dark mode. It scrolls to each component, opens containing details, blocks external requests and script files, and stops animation. This isolates static layout. It does not exercise live canvas runs, scripts or printing.

All 26 pairs kept their document dimensions and scroll position. Twenty-two matched pixel for pixel. The two diary pages differed by 76 and 159 pixels on desktop, 117 and 120 on mobile. Repeating the switch with the original rules on both sides produced the same four pairs. Every one of those eight PNG files matched its counterpart byte for byte. The separate route test checks the built stylesheet links and order under a deployment prefix.

## Repeating the comparison

Use the checkout from branch `work/paper-css-1225`. The [compiler](compile.rb) takes the original entry point from `24d716c23` and uses the same partials for both versions. With the Docker preview at `127.0.0.1:8080`, run these commands from the site root. The original full-size PNGs, measurement JSON, rejected split and diagnostics stay on the PC under `C:/dev/site-takeover-worktrees/tools/out/20261225-finish-transfer`.

```powershell
$env:OUTPUT = Join-Path $env:TEMP "finish-comparison"
$proof = "artwork/concepts/looks/2026-12-25-finish-transfer"
bundle exec ruby "$proof/compile.rb"
node "$proof/parity.cjs"
node "$proof/parity.cjs" --control
bundle exec ruby test/page_directions_test.rb
```
