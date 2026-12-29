# Does it help to start the rooms sooner?

The first step after entering the house is still slow. On December 29 I went back to [the gate](../2026-12-29-one-fade/README.md) and watched the queue between the chair and the eleven rooms. The rooms were all there a second before their shaders went to the driver. Could that second go away?

![The first two descents on each path. The original is at left, the overlap trial at right. The stone, planted edge and handrail have arrived in both.](stairs.webp)

I let the rooms gather for 220 ms while the chair was waiting for the driver, then submitted the rooms once the chair had sent its last program. Both groups still waited for their own work to finish. The previous 180 ms gathering period began once the preceding group had finished.

| Median over two visits per version      | Existing |  Overlap |
| --------------------------------------- | -------: | -------: |
| Last room ready to start of compilation | 1,120 ms |    84 ms |
| Full screen to walking                  | 6,696 ms | 7,860 ms |
| 95th percentile frame                   |    98 ms |   188 ms |
| Longest frame                           |   208 ms |   458 ms |

I kept the original order. Even the faster of the two overlap trials reached walking later than the slower control. Running both queues together can raise the total number of programs competing for the driver. This comparison changes two things together and cannot tell us how much of the delay comes from either one alone.

[All four visits](visits.csv) had one reveal of eleven rooms, 1,001 collision meshes, 967,264 collision triangles and zero duplicate links. The browser entered full screen and walked on the RTX 3080 Ti. A separate reflection test ran during the start of the first visit. The second comparison ran in the reverse order and gave the same direction of change. These are instrumented source builds.

## Replay

The PC holds the unabridged records and scripts in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-overlap`. From the repository root, serve the December 29 site at `127.0.0.1:8080`. The generator reads the original modules at `b8775edd3`. The proxy uses port 4189.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-overlap"
$p = Join-Path $env:TEMP ("room-queue-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $p
Copy-Item -LiteralPath "$study/make.cjs", "$study/probe.cjs" -Destination $p
node "$p/make.cjs"
node "$p/probe.cjs"
foreach ($name in "current1","overlap1","overlap2","current2") {
  node "$p/compare.cjs" $name
  if ($LASTEXITCODE) { throw $name }
}
node "$p/summarize.cjs" 2
```
