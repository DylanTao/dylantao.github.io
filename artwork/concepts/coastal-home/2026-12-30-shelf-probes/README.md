# Two active probes at the upper shelf

Both probes in the [shelf test](../2026-12-30-shelf-surface/README.md) survive. Probe 86 contributes at 262 of 638 sample positions, with 19.15% mean weight over the full strip. Probe 87 contributes at all 638 with 80.85% mean weight. Both positions are valid without relocation. No weight sum reached the 1e-6 floor.

The CPU replay reads the local static light cache and uses only scene inputs. It solves for the sky gradient from hemisphere, ground and the fallback constant term. The held-out vertical coefficient agrees within 4.21e-8. The two nonzero practical transport records correspond to lights 5 and 7, both switched off. [Probe inputs](probes.json) preserve the cache signature, reconstructed lighting, moments and relit coefficients. The score uses octahedral bilinear interpolation, variance visibility, orientation, the first-order diffuse basis and the dielectric multiple-scattering term. The original comparisons use native radiance only for scoring.

**All 64 full pixels still miss 1/1024.** The [peak error](probe-errors.csv) fell from 0.04436 to 0.04152 with the probes. Every standard local light lies beyond its cutoff by at least 2.48 m. The sun faces 360 samples before shadows. The prefiltered environment, shadow visibility and direct sun remain unresolved. The earlier half-float line integral and CPU face-center approximation also limit precision.

## Reproduce

Use the preceding shelf test's raw captures as DATA and script folder as SURFACE. Set CODE to this folder. Run the first command at the site root. Use a fresh external working directory for OUT. The second command writes the score CSV and fails the strict gate as expected.

```powershell
node "$env:CODE/probe.mjs" "$env:DATA" "$env:OUT/probes.json"
Set-Location "$env:OUT"
python -B "$env:CODE/verify.py" "$env:DATA" "$env:SURFACE" probes.json --strict
```

[prepare-map.cjs](prepare-map.cjs) is a syntax-checked hook for a future capture of the shader's environment input. In a fresh shelf capture environment it generates WORK/map.cjs instead of launching a browser. The hook has not run against a GPU. No browser or GPU work went into this follow-up.
