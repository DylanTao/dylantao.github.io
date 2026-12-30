# What reaches the glass when the shelf light switches on?

**The lamp response is reproducible without a native background. Absolute transmission still needs one.** This is an offline CPU comparison with saved WebGPU outputs, one frozen 640 by 360 bar crop and two native captures. The newer capture fails a separate repeatability requirement.

The 27 shaded draws leave 4,003 pixels incomplete under the gull. The 259 shelf pixels that change when the lamp switches on all have complete coverage. Their resolved difference matches the input to the earlier rear-glass calculation byte for byte. Both captures agree on camera, fog, the full set of 253 draw signatures and the order of the six transmissive draws.

[The test](glass.py) uses the saved WebGPU rear response and the positions, normals and optical coefficients reconstructed from front geometry. It adds the rear light to the independent 27-draw difference and computes the front optical response in NumPy. It uses binary16 mip storage and continuous bilinear interpolation. GPU sampler rounding can differ. Alpha tracks coverage separately from the transmitted lamp energy.

| Test on the earlier opal capture                       | Records exceeding 1/1024 | Peak linear error |
| ------------------------------------------------------ | -----------------------: | ----------------: |
| Lamp response without a native image                   |                        0 |          0.000115 |
| Same response with the rear path omitted               |                      114 |          0.002815 |
| Hybrid absolute color with the lamp on                 |                        0 |          0.000790 |
| Hybrid absolute color with the lamp off                |                        0 |          0.000706 |
| Dark control omitting static rear shading              |                    1,575 |          0.033210 |
| Dark control omitting the gull with alpha fixed to one |                      140 |          0.021057 |

All 1,718 addresses were tested. On the native renderer, 205 changed by more than 1/1024 against the required 100. The hybrid uses 224,471 pixels from the independent dark image and copies 1,926 pixels under rear glass and 4,003 incomplete gull pixels from the native dark image. Those regions come from WebGPU coverage. Filtering binary masks through the same optical model gave a nonzero contribution from the rear region to every record, and from the gull region to 301. Static rear shading is the larger remaining gap in this crop.

The [saved comparisons](comparison.json) retain the exact control. On the newer wide capture the original image differs from the instrumented run and its return over 14 channels at 10 pixels, peaking at 1.49e-8. Restoration and depth controls match. The earlier opal capture passes. Neither result demonstrates independent absolute glass, complete scene parity or speed.

## Reproduction

Use Python and NumPy, with ROOT containing the raw study directories below. From this directory run the strict test with `python -B glass.py ROOT`. It must exit 1 on these inputs. Run `python -B glass.py ROOT --check` to compare the complete result with the saved record, including that failure. This requires the same floating-point environment. Both commands only read local files.

- `2026-12-30-shelf-wide/capture/trial/measurement/captures` holds the wider shadow capture.
- `2026-12-30-shelf-cross/opal/captures` holds the qualifying prior capture.
- `2026-12-30-shelf-sediment/lime` holds the 27-draw run from the shelf-plaster study.
- `2026-12-30-shelf-glass/opal` supplies the rear response, its input and proof.
- `2026-12-30-shelf-front` supplies reconstructed optical fields and their hashes.
