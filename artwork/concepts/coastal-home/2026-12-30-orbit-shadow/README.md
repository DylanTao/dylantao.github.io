# After the turn

Turn the camera a little above the tide line, then let go. Around six tenths of a second later the light used to jump on the cliff, the roof and even the small stones on the beach.

![Top row before, bottom row after. Each row shows the last moving frame, the settled frame and the difference amplified eight times.](turn.webp)

The sun’s shadow map used to cover 36 metres on either side of the centre, then 39 during a turn and 36 again at rest. That extra space is useful for a pan. In a turn around the same point the old square already covered the whole view. Keep the existing fit when both the target and the required half-width are unchanged. A new target, a zoom into the next size, a forced fit and a walker still have their original rules.

| A pause at the last pose             |  Before |   After |
| ------------------------------------ | ------: | ------: |
| Shadow half-width in metres          | 39 → 36 | 36 → 36 |
| Time until the final draw            |  610 ms |  625 ms |
| Pixels with any RGB change           |  72,335 |       0 |
| Pixels changing by more than 8 steps |   9,655 |       0 |
| Largest change on a 0 to 255 channel |      68 |       0 |

[The before](before.json) and [after](after.json) runs use the same 1280 × 720 camera, exposure and sun. I compared each frame with the one that followed during the same visit. Across separate launches the final shadow matrices matched. [The separate stills](summary.json) differed at 291 pixels. Thirteen differed by more than two steps, all on the hillside. Matching the camera alone does not guarantee identical foliage between visits.

A first run landed at the starting angle with a difference of 1.4 × 10⁻¹⁴ in the view matrix. The final run seeds the random sequence and requests the initial yaw on the visible turn of the orbit. It keeps the exact matrix checks. Both visits use the revised air buffer. One uses the controller and shadow fit from commit `14c2dc13fb`. The other uses the new code. This study concerns shadow stability. It does not measure a frame rate improvement.

## Repeat

Run from the checkout with a local preview on port 8080. The [observer](orbit-shadow.cjs) reads the original frames before the controller restores the far plane. It waits for the normal rest draw and saves the full-size images outside the checkout.

```powershell
$dst = Join-Path $env:TEMP ('orbit-' + [guid]::NewGuid())
node artwork/concepts/coastal-home/2026-12-30-orbit-shadow/orbit-shadow.cjs $dst
node --test test/coastal-shadow-fit.test.mjs
```
