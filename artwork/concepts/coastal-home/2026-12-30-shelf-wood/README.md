# The next wood surface

One honey-ash draw touches 186 of the 195 mixed pixels in the [shelf test](../2026-12-30-shelf-hardware/README.md). It is the only neighbor in 182. Lighting that single mesh correctly would bring the number of fully comparable pixels from 64 to **246 of 259**. Of the remaining thirteen, six need brass, six bronze and one linen. Four also include wood. These are coverage bounds. No new material was rendered.

The [slot census](slots.csv) sorts the four sample identities in each pixel. The [draw and stream audit](coverage.json) identifies the original frame's wood as draw 27, mesh and material 11 in `assets/models/home/detail-stair-hall.glb`. The audit looks up the named object because the same material is used by other draws. WebGL and WGSL agree on all 1,036 slots on the strip, with the earlier two discrepancies elsewhere still present.

- The decoded position and index bytes match the saved draw exactly. Native Draco also supplies 2,852 normals, a white normalized 8-bit COLOR_0 and a varying normalized 16-bit COLOR_1. The shader capture contains diffuser attributes only. The presence of a second color stream alone does not establish a shading contribution.
- The GLB base color is linear (0.13, 0.085, 0.055), with metalness zero and authored roughness 0.45. The realistic branch in `assets/js/home-scene/realism.mjs` sets wood roughness to 0.48 and environment intensity to 0.7. Its world-space grain uses pixel derivatives for pigment filtering and bump normals. There is no base color image on this primitive.
- The [CPU ray check](bounds.json) finds a first wood triangle at every one of the 367 wood slots. Four triangle IDs occur. All intersections are in region 10, with geometric support only for probes 86 and 87 and active line lights 10, 16 and 17. The captured directional depth crop includes all four-by-four taps at these contacts even allowing any unit normal. The saved sky and probe inputs are available. The ray test does not certify native depth ties, pixel-center interpolation, hidden faces or derivative helper invocations.

**Next test.** Verify the active wood shader, uniforms and vertex bindings once. The existing capture records those for the diffuser only. Reuse the decoded geometry and test actual draw and face IDs before shading. Preserve the full mesh, original depth order and neighboring fragments so derivatives remain meaningful. Compare all 367 wood samples independently at 1/1024, then check the 182 newly complete lamp-on and lamp-off pixels and the original 64. Keep the other thirteen outside the complete-pixel claim.

## Reproduce

From the site root with CAP pointing to the previous shelf-sky raw capture and OUT to an external scratch folder, use the bundled Draco decoder and NumPy. No renderer is needed.

```powershell
$code=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-shelf-wood).Path
node "$code/audit.cjs" "$env:CAP" "$env:OUT"
python -B "$code/scope.py" "$env:CAP" "$env:OUT"
```
