# The light through the doors

December 30, 2026 · Y21

**The predicted glass colors now survive all 21 remaining transparent draws at the 1,718 sampled addresses.** Seven draws change these pixels. The curtain covers 128, and then each side of the facade, one door and a terrace guard passes in front of the bottles. The sky is visible in the glass.

I used the [earlier foreground predictions](../2026-12-30-glass-final/README.md) as the background. From there [the comparison](composite.py) carries the result of each draw into the next. Only after both images have been computed does it open the native color buffers for scoring. It checks RGBA after all 21 stages, including the 14 that leave these addresses unchanged. The final score also uses the saved full scene before postprocessing.

| Linear error, limit 1/1024    | Lamp off |  Lamp on |
| ----------------------------- | -------: | -------: |
| Largest error after the guard | 0.000557 | 0.000626 |
| Pixels outside the limit      |        0 |        0 |
| Omit the curtain              |      128 |      128 |
| Omit the sky reflection       |    1,718 |    1,718 |
| Reverse the lounge door faces |    1,296 |    1,296 |

The [saved scores](composite.json) include both exposure settings and their difference. The largest error in the change in light was 0.0000964.

## Two ways to miss the light

The [fabric test](weave/README.md) missed six samples using the CPU sine function. The replay uses an isolated 32 by 32 grid of the device’s procedural noise function. It contains no picture colors. Reproducing that grid on another GPU still needs a check.

The [door test](panes/README.md) hit the right pixels on both sides but lit the wrong side. Mirroring the door reverses its winding. The earlier [difference calculation](../2026-12-30-glass-final/window.py) now uses the same correction. Its saved scores stayed unchanged because it uses an absolute viewing angle.

This is a mixed CPU and GPU reconstruction for one camera and one instant, three seconds into the scene. The held-out pixels cover the bottles and hopper. Other transparent pixels, the final effects, motion and real-time costs remain open. The website continues to run WebGL.

## Replay

Use Python with NumPy. Set ROOT to the external directory with the raw studies and ARCHIVE to the repository’s coastal-home concept directory. First repeat the [glass and coverage checks](../2026-12-30-glass-final/README.md#replay), including a fresh dump of the predicted arrays. These runs use the same clean capture. Keep all raw images outside the site.

```powershell
$code = "$ARCHIVE/2026-12-30-shelf-window"
$capture = "$ROOT/2026-12-30-glass-final/live2/captures"
$inputFolder = "$ROOT/2026-12-30-glass-final/predicted"
python -B "$code/weave/check.py" $ROOT $ARCHIVE $inputFolder --check
python -B "$code/panes/score.py" $capture "$ROOT/2026-12-30-shelf-front/fields.bin" --check
python -B "$code/composite.py" $ROOT $ARCHIVE $inputFolder --check
```
