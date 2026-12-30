# The difference is in the window

In a separate run I recorded thirteen 2560 × 1440 frames. **145 pixels changed by more than two levels** in both same-camera holds. Every one fell over the three strips of curtain visible through the façade, between x 1129 and 1295 and y 433 and 488 from the upper left. The original mirror’s sampled colour and depth matched the first frame exactly.

![At the windows, both holds differ along the three curtain strips. Drawing to another colour target leaves the curtains within one level.](location.png)

The [controls](probes.csv) compare each frame with the first A. A redraws the original reflection. B keeps it. C runs the same render into a cloned target while the main scene continues to sample the original. All A repeats and C stayed within one display level. These observations point to a side effect of submitting the mirror draw. They do not identify the responsible shader or render state.

I also tried clearing a cloned target (D), rendering an empty scene to it (E), and incrementing the renderer frame counter after clearing (F). Each changed 175,908 sampled depth words in the original target, invalidating these as isolated tests. I retained them in the table. A future test should create an independent depth texture with its own backing storage before attempting those controls. This probe does not alter the [timing gate](../README.md).

To reproduce in a fresh folder, follow the parent setup through `prepare.cjs`, then run the commands below. Python needs NumPy, Pillow and Matplotlib.

```powershell
node "$env:STUDY/probe/probes.cjs"
node "$env:WORK/diagnose.cjs"
python "$env:STUDY/probe/pixels.py" "$env:OUT/captures"
```
