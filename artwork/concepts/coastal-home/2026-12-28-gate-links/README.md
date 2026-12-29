# Does each shader link need its own turn?

December 28, 2026 · [W2](../../../../docs/todo.md#w2-speed) · local main at `6bd2e02c6`

The [previous gate test](../2026-12-28-step-timing/README.md) changed the sizes and order of the batches sent to the graphics driver. Here I changed what happens when the driver reports that a program is ready. Usually the page reads its uniforms and attributes, then yields to the browser before checking the next program. How much of the wait at the entrance comes from giving up those turns?

I let several ready programs share up to three milliseconds in the same turn when two or more models arrived together. One expensive read can still go over budget. The trial kept the same limit on outstanding work, checked the driver before every link and still yielded for 16 ms if none were ready. The first view, single roots and separate finish checks kept their old scheduling.

## Measurements

I kept the current schedule. Three pairs reached Walk earlier in the trial. The eleven-model batch itself was slower in two pairs, and its median increased by 220 ms. The biggest apparent saving came in pair four. The listening room joined the other rooms in one fade and attached 185 ms after its programs were ready, down from 1,536 ms. The first collision reply also arrived before the Walk button became available in that visit. I cannot attribute the faster entry to the link change.

| Median in four visits, ms                    | Current | Trial |
| -------------------------------------------- | ------: | ----: |
| Full screen to standing                      |   7,014 | 6,560 |
| Eleven models, start of compilation to ready |   3,676 | 3,896 |
| Waiting after a ready program                |     199 |   106 |
| Waiting after no program was ready           |   2,536 | 2,675 |
| Collision builder to first reply             |     618 |   425 |
| Longest frame gap through entry              |     266 |   265 |

In the current visits the page made 51 to 68 checks that found no ready program. The next useful trace would identify which program was pending at each of those checks. The wait intervals include frame rendering, task scheduling and work in the driver.

I checked the railings, steps and landing in each image. All eight walks used the worker, loaded eleven details and ended with 1,006 collision meshes and 961,340 collision triangles. No program linked twice and the console stayed clear.

The [eight visits](visits.csv) used Chromium on the RTX 3080 Ti at 1920 × 1080, the lizard at 1 pm and a moving 640 × 360 reflection. I pressed Walk while the entrance was opening. Standing starts at the request for full screen and ends when the page enters Walk. The program interval is the longest wait from a room joining the batch to its programs and finishes being ready. Frame gaps are between animation callbacks through entry. The link counts and wait sums cover multi-model queues before entry only. Waits include other work the browser could do while checking the driver. They do not measure the time spent inside the GPU.

![Four pairs of visits to the entrance stair after holding W. The left column shows the usual schedule and the right column shares a short turn.](stairs.webp)

## Repeat locally

Run from the checkout with the site available on port 8080. The [probe](compare.cjs) uses a temporary read-only proxy on 4139. The browser receives the instrumented scripts in memory. The [summary](summarize.cjs) writes the table and paired stair views beside the traces.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-28-gate-links"
$env:OUT = ".jekyll-cache/visual-qa/gate-links"
foreach ($name in "current1","budget1","budget2","current2","budget3","current3","current4","budget4") {
  node "$study/compare.cjs" $name
  if ($LASTEXITCODE) { throw "Walk failed" }
}
node "$study/summarize.cjs"
magick.exe "$env:OUT/stairs.png" -quality 90 "$env:OUT/stairs.webp"
```
