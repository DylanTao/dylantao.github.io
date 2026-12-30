# Coastal sky at the original camera tilt

The camera in this trial orbits a fixed coast at 3 pm Pacific on June 21, 2026. [The renderer](visible.mjs) uses the site's sphere and current camera. It rebuilds the sky and terrain inputs from the [reflection study](../2026-12-30-sun-sky/day.mjs), including two top-down terrain passes from the local GLBs. The dome takes the observer's height, direction and far clipping plane into account. A march skips the strip where the main camera sees the actual coastal mesh. Solar and lunar disc shading use the site's light parameters.

Draw the dome after the 14 opaque surfaces, once per submitted pose. It writes scene-linear RGB and owner 15 at depth 1, leaving the original depth buffer intact. The dome already applies atmospheric haze. A later haze pass should pass those rays through. The input generation and shader never consume native sky colours or depth. Camera and terrain vary with viewpoint, while weather, lighting and simulation time remain fixed.

## Controls

The [CPU audit](check.json) covers both resolutions. The original sphere coordinates, indices, regional height map and camera arguments agree with the native capture. The independently generated sky table and transmittance need not be byte-identical to the GPU tables. The directions of both discs remain outside the six view cones, so this sequence does not validate direct disc radiance. The audit reports the angular distance to the cone, before expanding each disc by its shader cutoff. The terrain depth attachment has implementation-dependent storage. The byte estimate counts four bytes per texel for that temporary attachment.

The [diagnostic comparison](diagnostics.json) uses the original 720p trial, including the repeated pose. All 290,990 exposed rays have identical xyz directions. Of the 20 colour discrepancies above 1/1024, 18 have different terrain intersection distances. The other two instances are the same point on the opening and closing view. There, the ray and distance agree but one terrain height sample differs by 0.046875 metres. Starting from the same measured direction, distance and eye, a CPU comparison of fused and separately rounded multiply-add places the two hit estimates 0.000003815 metres apart along z. This identifies a sensitivity to rounding before texture lookup. It does not identify a compiler instruction at that sample.

[The two precision variants](travel.mjs) test that explanation. Both use fused ray travel during the terrain march, bisection and surface shading. The full variant also fuses the curvature and step-size calculations. The CPU estimate uses a binary64 intermediate rounded to binary32. Only the subsequent full-image comparison can establish whether the change meets the original gate.

## Reproduce

Run from the site root with Node 24 and the same relative study locations in the archive. Use the original orbit commands and separate output directories. Set `$study` to this directory. For each row, use the normal host command with the given environment settings. Clear both variables after testing. Keep all reference and raw output folders outside the checkout.

| Run                | `SKY_HOST_FILE` under this directory | Extra environment                                              |
| ------------------ | ------------------------------------ | -------------------------------------------------------------- |
| Original           | `visible.mjs`                        | None                                                           |
| Diagnostic outputs | `probe.mjs`                          | Set `SKY_TAP` to `ray`, `slopes` or `surface` in separate runs |
| Fused point        | `travel.mjs`                         | `SKY_TRAVEL=point`                                             |
| Full               | `travel.mjs`                         | `SKY_TRAVEL=full`                                              |

For diagnostics, the host identifies background pixels from unchanged depth because output alpha carries a measured value. The ray output is direction xyz and hit distance. The slope output holds the four terrain heights in −x, +x, −z, +z order. The surface output holds scrub, rock, sand and the vertical normal component. Both terrain outputs are zero when no land is hit.

```powershell
node "$study/check-sky.mjs" "$native/native2" "$native/native3"
python "$study/comparison.py" "$native/native2" "$output/trial2" "$native/probe2" "$output/ray2" "$output/slopes2" "$output/surface2"
```
