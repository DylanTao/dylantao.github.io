# Can the shelf supply its own missing background?

Run `python bounds.py <captures>` against the **rear** capture directory from the [shelf experiment](../2026-12-30-emission/README.md). This is a CPU check of the same 24× crop. The lamp is found by its captured material tag. Draw IDs can vary. No colour is fitted.

The material retains its lit substrate when emission is switched off. The opal surface in `bin/coastal_estate_architecture.py` has linear albedo (0.87, 0.73, 0.51), roughness 0.4 and no metal. A line of intensity 0.6 runs from x −1.58 to +1.58 at y 4.205 and z 15.38, as authored in `bin/update_coastal_arrival_stair_hall_manifest.py`. The lamp’s intensity 0.578 divided by its authored 1.7 gives the active schedule level of 0.34.

I integrated that finite line over the lower horizontal face using Lambert’s cosine term, as in `assets/js/home-scene/light-installations.mjs`. The front face sees no direct light from the line behind it. Four standard sample rays per pixel estimate the face split on the decoded box. The line is shaded at the pixel centre on each face. This approximation omits rasterizer subpixel snapping, interpolation details, other lights, reflected light and material shading beyond the line. The observed residual cannot be assigned to any one of those terms.

## Measurements

Of 259 affected texels, only 64 cover all four samples. This avoids guessing what lies beyond the fixture. The geometric estimate puts one sample on the lower face in 36 cells, two in 22 and three in six. The calculated red channel ranges from 0.61689 to 8.49714. The measured shelf-off red channel ranges from 0.71143 to 8.57031. All 64 estimates miss the unchanged 1/1024 RGB bound.

The previous direct test missed 49 cells in total, including 22 with full coverage. Adding only the estimated direct response to the resolved control still misses 20 of 64. Sixteen prior errors persist and four new ones appear. Keep this as a failed approximation.

Two latent red values 0.49 half-float steps on either side of 8.0625 both round to 8.0625. Adding the same emission before rounding gives 8.6328125 and 8.640625. Those possible outputs are separated by more than twice the allowed error. Fourteen full-coverage cells admit such a spread in some channel, including ten previous misses. This illustrates loss of precision in the resolved value. It does not identify the actual latent samples or prove any particular rounding path caused an observed error.

## Next test

First verify that complementary nested WebGL sample-coverage masks can isolate a single sample on this backend using a known quadrant pattern. Stop if sample identity, count and radiance cannot be verified. Capture the non-emissive light before target conversion as per-sample float32 or a high half plus a scaled residual. Keep the original geometry and lighting. Reintroduce the independently computed WebGPU emission before each sample is rounded and resolved. Never use the lit answer as an input.

Require all 1,040 source checks, exact depth and unchanged controls, at least 100 affected foreground terms and the same 1/1024 maximum over every foreground term and all 230,400 background pixels. If one cell fails, preserve it. This isolates the effect of resolving early while retaining the WebGL substrate.
