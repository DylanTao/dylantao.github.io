# Rebuilding the light probes from the house

The exterior view depends on a room the camera has already left. The [cliff study](../2026-12-30-lit-cliff/README.md) starts at 3 p.m. Pacific on June 21, 2026. The routine puts the visitor in the lounge, which loads a separate table of sunlight reflected into the room. That contribution remains on eight probes after switching to the exterior. Leaving it out changes 96 coefficient values, by up to 0.357164 in absolute value.

[The CPU reconstruction](probe-textures.mjs) reads the shipped manifest, light field and lounge solar table. It decodes the baked transport, computes the daylight and weather, calls the room and lamp schedules, then combines the sky and 28 practical sources into four first-order spherical harmonic coefficients per color at each of 128 probes. It packs the positions, visibility moments and coefficients as RGBA32F. It reuses the site's lighting model and baked data. It does not rebake the geometry or reproduce the shadow map or environment reflections.

[Measured results](probes.json) cover three camera positions and one repeated position at each of 1280 × 720 and 1920 × 1080. The same three textures matched all eight captures byte for byte. That is 141,312 unique bytes and 1,130,496 bytes compared, with no changed words. The comparison concerns inputs to the renderer. A texture match alone cannot establish visual agreement for the final frame.

## Reproduce

Use PowerShell from the site root with Node 24.13 or later on a little-endian machine. Set `$study` to this directory. The first check regenerates the textures and verifies their hashes against the saved measurements.

```powershell
node "$study/verify-probes.mjs" --check "$study/probes.json"
```

The following isolated generation uses Node's permission model. It can read the scripts and three house records. It has no read access to the measurements, capture directories, camera files, shader uniforms or reference images.

```powershell
$study = (Resolve-Path $study).Path
$out = Join-Path $env:TEMP "cliff-probe-textures"
New-Item -ItemType Directory -Force -Path $out | Out-Null
node --permission `
  "--allow-fs-read=$study/verify-probes.mjs" "--allow-fs-read=$study/probe-textures.mjs" `
  "--allow-fs-read=$pwd/assets/js" "--allow-fs-read=$pwd/assets/models/home/manifest.json" `
  "--allow-fs-read=$pwd/assets/models/home/static-light-field.json" "--allow-fs-read=$pwd/assets/models/home/lounge-solar.json" `
  "--allow-fs-write=$out" "$study/verify-probes.mjs" --write "$out"
```

For direct byte comparisons, set `$small` and `$large` to the raw capture directories produced by the cliff study. The verifier generates all textures before opening any camera metadata or texture dumps.

```powershell
node "$study/verify-probes.mjs" --measure "$out/measurements.json" "$small" "$large"
```
