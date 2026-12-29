# The same cliff with the house and water

December 29, 2026 · [Geometry study](README.md) · [All samples](site.json)

**Keep the existing renderer.** View culling cut the near geometry count by 3.2% across passes. It left the draw-call count unchanged and showed no speed benefit. The shore images matched. Across the bay three color channel values differed by at most two levels. Switching to Pencil left two values different by one level.

![Source on the left and culled cliff on the right. The rows show the shore, the full bay and a switch to Pencil.](replay.jpg)

| View          | Median triangles, source → tiled | Calls, both | Median draw and sync, ms |
| ------------- | -------------------------------: | ----------: | -----------------------: |
| Shore         |            4,546,716 → 4,401,634 |       2,910 |              34.5 → 36.5 |
| Bay           |            5,950,912 → 5,896,334 |       4,393 |                  41 → 42 |
| Bay in Pencil |            7,409,409 → 7,327,542 |       5,637 |                  53 → 54 |

These are repeated submissions across the complete scene, including secondary passes. They count the same triangle more than once. The site prepares six foundation meshes before drawing. This trial preserves their positions, materials and full indices. A browser-only wrapper chooses 8 m patches by testing their bounding boxes against the main camera frustum. Each patch uses the center of each face's bounds for assignment. Reflection cameras retain the original indices. An initial guard for automatic shadow updates skipped both Photoreal comparisons. The measured version restores the original index and draw range during explicit shadow callbacks. The paired pictures check the visible result at a fixed sun angle. They cannot rule out missing casters from another angle.

The test alternates source, tiled, tiled and source. Eight warmups precede 12 samples per method at 960 × 600 in Chromium, on an RTX 3080 Ti. We time from the renderer counter reset through the final scene draw and a synchronous one-pixel readback. Scene updates before the reset, UI composition and screenshot encoding are outside the timer. Frames 29 and 30 supply the images. The sun is fixed at 4:15 pm Pacific and reduced motion is on. The short run, other local workloads and browser overhead make differences of a few milliseconds inconclusive.

## Repeat

With the matching checkout served at http://127.0.0.1:8080, run the following from the repository root with Playwright Chromium installed. The lab uses the local controller source in its own page. All other assets come from the server. The recorded controller URL carried the ink-tail-20261229 revision.

```powershell
node artwork/concepts/coastal-home/2026-12-29-adaptive/scene.cjs site-test
Set-Location .jekyll-cache/visual-qa/adaptive/site-test
magick.exe montage shore-full.png shore-tile.png bay-full.png bay-tile.png pencil-full.png pencil-tile.png -tile 2x3 -geometry 390x245+2+2 replay.jpg
```
