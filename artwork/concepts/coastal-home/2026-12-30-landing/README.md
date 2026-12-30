# Two steps down

From the car, I could see the beach and a dark slab. I couldn’t tell where to put my foot.

![The grey landing and the warm cut stone at the same noon cameras. From the beach the two edges also catch the handrail light at night.](steps.webp)

The [walk and ray tests](route/README.md) found two 120 mm drops and a finish problem. The sandstone had grain on its vertical faces and almost none on top. The last slab already sat within 9 mm of the sand. I kept the shape and the path.

A [first pass](first.patch) put a white stripe on each step. It looked like tape. The final band is 40 mm of warmer honed stone with an 8 mm groove behind it. Both follow the measured drops. The grain fades with distance and the shader filters the band across a pixel. The cap beside the stairs gets the same cut surface. The adjacent natural bluff keeps its original finish. All three use the existing sandstone program.

## Looking down, looking up

[Recorded pixel values](steps.csv) compare the same strips of stone at the same position and angle. At noon the grey level of the old upper edge differed from its tread by 0.61 out of 255. The new edge differs by 37.31. On the lower step the difference went from 2.10 to 41.68. At 8 pm the differences were 39.88 and 25.22. These are image measurements from one Walk camera, with the existing light above the rail. They do not establish safety or visibility at every angle.

[Before](paired.json), [after](served.json) and [after dark](night.json) include the exact eyes and source digests. The first two rows use the same noon light. The bottom row looks back from the beach with the new material at both times. The board uses full-resolution crops, with no changes to exposure.

## Repeat

Run from the repository root on Windows with the preview on port 8080, Chromium, Playwright, Python and Pillow. Keep the browser on the same graphics adapter. The script uses native fullscreen. Camera records must match before comparing measurements. The first-pass patch applies to the revised shader in a separate scratch checkout.

```powershell
$dir = (Resolve-Path artwork/concepts/coastal-home/2026-12-30-landing).Path
$env:NODE_PATH = (Resolve-Path node_modules).Path
$lab = (New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))).FullName
python -c "import subprocess,sys,pathlib; pathlib.Path(sys.argv[1]).write_bytes(subprocess.check_output(['git','show','b02f05d7f0:assets/js/home-scene/realism.mjs']))" "$lab/before.mjs"
$env:VIEWS = "landing,arch,steps,exit,gate,tread,in,lip"
$env:PM = $env:NIGHT = $env:ROCK = $env:WIDTH = $env:HEIGHT = $null
$env:MATERIAL = "$lab/before.mjs"
node "$dir/views.cjs" "$lab/paired"
$env:MATERIAL = $null
node "$dir/views.cjs" "$lab/served"
$env:NIGHT = "1"
$env:VIEWS = "landing,arch,steps,exit,gate,tread,in"
node "$dir/views.cjs" "$lab/night"
python "$dir/compare.py" $lab "$lab/board"
```
