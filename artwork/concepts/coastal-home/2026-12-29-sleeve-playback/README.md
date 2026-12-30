# A crease that hardly moves

I tried the [two strips of cloth](../2026-12-29-sleeves/README.md) on the lizard at the keyboard. The crease is easy to see when the elbow bends. It stays in almost the same place through the entire typing loop. I prefer the original sleeve.

![From the same angle at frame 31, the original shirt, the moving strips with normals rebuilt across the whole shirt, then with just the affected normals rebuilt.](replay.webp)

The camera is close and the lighting is fixed. The figure is alone in this browser test. The shoulder and the bent arm use the delivered model and typing animation. The cloth comes from the site's XPBD solver with a 20 mm travel limit. This trial used no NeDO weights.

## How much does the sleeve move?

Each side kept only two keys for 97 frames. In the browser the reconstructed offsets at 78 supports stayed within 0.463 mm of the simulation. The largest change from one frame to the next was 0.0053 mm, followed by a 0.500 mm jump back to the beginning. Holding each pair at its mean took out that jump with the same peak error. The bend comes mostly from the skeleton.

None of the 7,566 segments from the original supports to their displaced positions crossed the 388 skin triangles assigned to the upper arms and forearms. This check misses existing intersections, the space between supports and the rest of the cuff. A full garment still needs a contact test.

## Cost on the PC

| Typing at 720 × 540                        | Median milliseconds per frame |
| ------------------------------------------ | ----------------------------: |
| Delivered figure                           |                         0.093 |
| Move the vertices, leave shading unchanged |                         0.271 |
| Rebuild all shirt normals                  |                         2.690 |
| Rebuild local normals                      |                         0.362 |

The [player](player.mjs) projects each offset back through the blended bone transforms. It spreads the correction over 1,996 nearby vertices. Rebuilding just the affected normals uses all the faces touching each of those corners. All 2,439 normals matched the full calculation on every sampled frame. Beyond that region the local version keeps the artist's normals.

[Measurements](trial.json) include posing the figure, drawing and one pixel readback every 97 frames. I took the median of 12 batches per version in alternating order after 24 warmup frames each, in Chromium 145 on an RTX 3080 Ti with WebGL2 and D3D11. Unpacking six clips took 1 ms and setting up the two typing strips took another 18.1 ms in this run. These are isolated figure costs. They exclude the house, loading and decompression.

[Six clips per figure](sizes.csv) take 4,372 to 5,232 bytes including boundaries. The test player adds 2,178 bytes with level-six gzip before minification. [Counting each figure with its own bedding](budget.csv), this would put two first scenes over the four MiB ceiling, by 1,767 and 718 bytes. Keep this off the first load. If another trial earns a place, start with a whole sleeve in a wider gesture and compare it with the garment already there.

## Repeat

Run from the site root on Windows with Node, the site's Playwright Chromium installation, Python and an NVIDIA GPU. The [driver](driver.cjs) intercepts browser requests locally. The [browser test](study.mjs) checks the native pose, support errors and normal agreement. The [budget](budget.py) uses the current transfer test, so the margin changes as the site changes.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-sleeve-playback"
$env:NODE_PATH = (Resolve-Path node_modules).Path
$env:OUT = Join-Path $env:TEMP ("sleeve-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:OUT
node "$study/prepare.cjs"
python -B "$study/budget.py"
node "$study/driver.cjs"
magick montage "$env:OUT/original.png" "$env:OUT/playback.png" "$env:OUT/local.png" -tile 3x1 -geometry 425x319+1+1 -quality 94 -background "#fcfaf5" "$env:OUT/replay.webp"
```

The [preparation script](prepare.cjs) adds four-byte lengths and emits the original coordinates alongside the packed clips in the output directory. The PC keeps the unscaled frames, earlier timing runs and raw strips at `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-sleeve-playback/`.
