# Handrail and gull depth audit

**The handrail lies in front in both disputed samples.** Projecting the stored geometry in float64 places the front surfaces just 0.916 and 0.446 of a 24-bit depth step apart. Both draws cover those locations. The raw WebGPU draw still fails two ownership checks. This CPU diagnostic does not change the renderer or count either sample as passed.

## Evidence

The script compares all 921,600 native and WebGPU sample IDs before selecting the two conflicting draws by identity. It repeats that search on a second capture. The two runs differ at 3,418 unrelated slots in each API, yet they return the same two conflicts. Their projection, draw descriptions, posed positions and triangle indices match for this pair. At both sites the native unrounded RGB agrees with the other rail sample in that pixel and differs from every gull sample there by more than 1/1024. Color is used only to check the IDs.

The script projects all triangles of both double-sided objects into the full gull bounding box. It tests the four standard sample positions against triangle interiors, rounds projected XY to 1/256 pixel and keeps the nearest interpolated depth within each draw. It uses the original submitted order for less-or-equal ties. Both shapes cover 304 samples. Three are less than one depth step apart. All 304 have the rail in front under continuous float64 interpolation, matching native ownership. A further 1,805 rail samples and 15,174 gull samples are visible outside the shared coverage. Every native sample belonging to either object inside the box is covered by its own projected triangles.

## Controls and limits

- With no XY snapping the overlap falls to 303. Both disputed locations still belong to both shapes, with the rail nearer. Reversing sample order causes 18 continuous-depth ownership failures among 302 comparable overlaps.
- Converting clip Z to zero-to-one before division in float32, then quantizing interpolated depth to 24-bit UNORM or float32, predicts the second WebGPU miss. The first still disagrees. Replacing the divide with a reciprocal multiply adds a different error. Quantizing only the final float64 depth also loses a different slot.
- These alternatives model arithmetic sensitivity. Neither the implementation's internal depth plane precision nor the exact post-skinning native clip coordinates were captured. This camera sees only one occlusion direction for the pair. The test cannot prove the precise driver path.

A useful follow-up would record both post-vertex clip streams and per-sample depth for these two draws before the shared depth test. Compare conventional and reversed float depth in an isolated replay over the original complete ownership mask. Keep the existing two misses until an actual GPU draw clears that test.

## Reproduce

Run `python diagnose.py <raw-shelf-cross>` with Python and NumPy. The argument contains `trial/measurement/captures` and `opal/captures`. The default check compares the complete diagnostic and input SHA-256 hashes against [result.json](result.json). The raw captures remain external. The optional `--record` switch writes a fresh record beside the script.
