# Did the new bird arrive?

On a return visit the cliff still held yesterday’s cormorants. The page requested a new controller. Its dependencies and the address the model loader fetched still pointed to cached files.

I tested the change with four persistent local profiles. Each browser had a control and an updated version. Each profile made four visits, first cold, then warm, once after replacing the files, and once again without further changes. The local server returned a fresh document and allowed browsers to cache the static files for ten minutes.

| After replacing the files               | Browser requests for the three modules | Bird models fetched | Planting test vertices |
| --------------------------------------- | -------------------------------------: | ------------------: | ---------------------: |
| Chromium and WebKit, previous addresses |                                      0 |                   0 |                     75 |
| Chromium and WebKit, new addresses      |                                      3 |                   1 |                  3,325 |
| Next visit, new addresses               |                                      0 |                   0 |                  3,325 |

The [sixteen visits](warm.csv) record the model digests and the geometry made by the planting function. All 28 animals loaded on every visit. Both browsers fetched the new cormorant and reused the seven other models. The home page now supplies a content-specific address for each changed file. The wildlife loader resolves the bird through the same import map as the modules.

## Seven little pictures

The Style slider had the same problem on every page. The first visit opens Thermal. The next visit reuses the same seven images. Replacing every file while keeping the same addresses left all seven decoded images unchanged. With the individual addresses from the rendered blog page, all seven pictures changed. The next visit fetched none. Swapping only Thermal for its previous image fetched just that file and left the other six unchanged. Restoring the current version used the cached copy. No picture was requested while the panel was closed.

The [pixel comparison](styles/style-cache.csv) ran in Chromium and WebKit, with seven visits per browser. It uses the previous images at `18c76a049b`, the old slider at `b02f05d7f0`, and the current pictures and slider. The [script](styles/style-cache.cjs) mounts the slider in isolation and reads the decoded pixels in a 2D canvas.

## Repeat locally

Start the local site on port 8080. Run the following from the repository root. The script writes its browser profiles and logs in a new temporary directory.

```powershell
$repo = (Get-Location).Path
$check = Join-Path $repo 'artwork/concepts/coastal-home/2026-12-30-warm-bird/proof.cjs'
$temp = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
Push-Location $temp
try {
  foreach ($engine in 'chromium','webkit') {
    node "$repo/artwork/concepts/coastal-home/2026-12-30-warm-bird/styles/style-cache.cjs" $repo $engine http://127.0.0.1:8080/blog/
    if ($LASTEXITCODE) { throw "$engine previews failed" }
    foreach ($mode in 'control','current') {
      node $check $repo $mode http://127.0.0.1:8080/ $engine
      if ($LASTEXITCODE) { throw "$engine $mode failed" }
    }
  }
} finally { Pop-Location }
```

The [fixture](proof.cjs) starts from the bird and modules at `86389c67c8` with planting from `a5d36325b7`. It compares the delivery path at `b02f05d7f0` with the local checkout. It runs the actual modules, model loaders and Draco decoder. It does not measure rendering speed, the live host’s cache policy or a physical phone.
