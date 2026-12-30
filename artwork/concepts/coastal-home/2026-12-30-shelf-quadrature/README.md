# Is either line light close to the integral?

At the two disputed wood samples, WebGPU was closer. Its peak error in the direct diffuse contribution was **0.00024444** against an independent integral. WebGL’s was **0.00181759**. Across all 367 slots the two implementations exceeded 1/1024 in 28 and 30 slots respectively. The worst diffuse error was about 0.007116 for both. Matching one another therefore left some shared errors undetected. The [original API comparison](../2026-12-30-shelf-last/README.md) remains unchanged.

Every slot retained its measured surface position, both view normals, both pigments and both installation-light sums. Three lights contribute at these addresses. The scope check excludes point contributions and region fades. The [199 distinct records](slots.json) retain all 367 sample addresses as four times the pixel index plus the sample number. Address 440690 and its neighbor 440691 were the original misses. The [results](comparison.json) also report five controls chosen by address quantiles.

## Independent reference

For each light, integrate max(0, n · r) / |r|³ over arc length. Here r runs from the surface position to a point on the light. Clip at the change of sign of the numerator. To concentrate quadrature nodes near a close light, write the signed distance from the closest point on the infinite line as h tan θ, where h is the perpendicular distance. Evaluate the original vector integrand and the Jacobian at each node. The code uses 60 decimal digits and independent 16- and 24-point Gauss–Legendre rules. Their largest observed difference across individual line integrals was 4.24e-37. This agreement is a convergence check. Inputs still have the precision of the source shader.

The two sets of measured normals produce at most 8.35e-8 separation in reference irradiance. To express error in linear RGB, multiply the irradiance difference by the captured diffuse color and grain pigment, then divide by π. No measured irradiance enters the numerical integral or either candidate.

## A stable endpoint expression

Let u and v be the endpoint vectors after clipping, q and r their lengths and L the remaining segment length. Integration along the segment gives

```text
I = L × (dot(n, u) / q + dot(n, v) / r) / (q × r + dot(u, v))
```

A clipped endpoint has zero projected contribution exactly. For a negative endpoint dot product, replace the denominator by |u × v|² / (q × r − dot(u, v)). Evaluate the cross product from the original ray and full segment direction, then multiply by the retained length fraction. This avoids subtracting nearly equal products when a nearby line spans opposite directions.

On the measured inputs this form peaks at 3.21e-7 in float32 direct diffuse error. Its float64 result is within 1.43e-14 of the quadrature irradiance. Degenerate sources, exact contact and finite emitter width require a separate physical specification. These results cover this view and light configuration.

## Reproduce

With Python, NumPy and mpmath, run `python verify.py` to recompute every integral. To regenerate the compact inputs, use a fresh external output directory and the raw files from the preceding study. Set LAST to the preceding archive and RAW to its external run directory.

```powershell
python extract.py "$env:RAW" "$env:LAST" "$out"
python quadrature.py "$out/slots.json" "$out/reference.json"
python compare.py $out
```
