# A gap above the web

The toes already sit on the rocks. The lower leg stopped short of the web. Pointing the leg into the web and scaling it along its own axis closes the gap without moving the feet.

![Original and fitted legs from four positions on the beach. The feet and rock stay put.](contacts.webp)

## Four views from the beach

I took the first two views in the shade and the others in direct sun. At each stop I captured the fitted bird, reset only the lower leg angle and length, then restored the fit. The original pose in the first view also matches the earlier Walk capture across the centre of the frame. The restored crops differ from the first fitted ones by at most one channel level. [Camera positions and module versions](birds.json) record the run.

To repeat the captures, serve the site on port 8080. On Windows, run the following from the site root with Playwright, Pillow and Segoe UI available. The last command writes the enlarged comparison beside the script.

```powershell
$dir='artwork/concepts/coastal-home/2026-12-30-perch'
$env:NODE_PATH=(Resolve-Path node_modules).Path
$session=Join-Path $env:TEMP ("perch-"+[guid]::NewGuid())
node "$dir/views.cjs" $session
python "$dir/pairs.py" $session
```

## Contact with the rock

Run these CPU checks from the site root. They use the deployed GLBs, the perch survey and the local Three.js test helpers. Replace `$dir` with the path to this folder.

```powershell
node "$dir/webs.mjs"
node "$dir/residents.mjs"
```

- `webs.csv` compares both feet on each of the four rocks. The original leg and web have no triangle crossings. The nearest leg vertex is 12.755 mm from the web. Aiming at (0, -0.002, 0.006) relative to the foot and scaling along the leg by 1.128794 produces 29 crossings across 16.653 mm. All six web heights remain unchanged, sorted lowest first in millimetres. As a negative control, `node "$dir/webs.mjs" 0 -0.002 0.006 1` must fail. Aiming alone leaves the surfaces apart.
- `residents.csv` runs the actual wildlife update with native models and the adjusted coast. The 72 ankle checks over nine times span standing, drying, looking, preening and shaking. The two lowest web points lie between 0.57 mm below and 1.78 mm above the stone. The corrected leg clears the rock by at least 7.18 mm.
- The same check finds the nearest skin vertex on each of three sea lions and three seals between 0.65 and 1.17 mm above the runtime ground patch in 54 poses. For 30 gull feet it samples the web triangles on a barycentric grid, with 15 subdivisions per edge on the cliffs and 60 at the rail because the toes overhang it. The largest sampled deviation is 0.20 mm.

These are geometric checks of sampled poses and contact surfaces. They do not measure visibility from the visitor camera, prove contact at every animation frame or rule out intersections between samples. A positive nearest-vertex distance can coexist with genuine contact between triangles.
