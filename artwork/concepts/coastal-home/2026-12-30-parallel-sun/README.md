# When the shadow camera moves

A sunlit curtain should cast the same pattern after a sideways shift of the shadow camera. A nearby lamp should still be brighter through the middle. This small test found a problem that a normal view of the house made hard to isolate.

![Two rows of three shadow maps. The middle swatch was darker than the left one. They match after the fix. The spotlight at right retains its falloff.](masks.png)

The top row is the previous shader. The lower row uses the current shader. The columns are the centred sun, a sun camera shifted six metres and a spotlight. Each pixel is one real shadow sample on a 128 × 128 map. White means light passed through. Inspect at native size to avoid resampling the pattern.

| Measurement                                |    Before |     After |
| ------------------------------------------ | --------: | --------: |
| Centred sunlight, transmitted samples      |     5,461 |     5,461 |
| Shifted sunlight, transmitted samples      |     3,109 |     5,461 |
| Changed samples between the two positions  |     2,352 |         0 |
| Spotlight centre / edge, each out of 1,024 | 341 / 191 | 341 / 191 |

The depth shader had relied on a camera flag that was false for this pass. It treated the sun as a light at the shadow camera. The projection matrix now determines whether rays are parallel. A spot still uses the point on the cloth. A separate distance pass still handles point lights.

In the actual exterior, 41 packed shadow texels changed in each of three poses and the repeat at a 2,048-square map size. The change is small in the full scene. The lighting cache was rebuilt. Its traced data stayed identical over 318,690 rays.

## Reproduce locally

Use the site at port 8080 and run from the repository root. The comparison loads the previous shader from Git at 3928b91a77. The output path must be unused.

```powershell
$env:COASTAL_BASE_URL = "http://127.0.0.1:8080/"
node --test test/coastal-contact-rendering.test.mjs
node artwork/concepts/coastal-home/2026-12-30-parallel-sun/weave.cjs "$env:TEMP/sun-masks.png"
```

## Holding a gesture across a change of view

In Orbit, a held touch from a 390 × 801 viewport could swing the camera from yaw 3.24 to 0.60 after a turn to 844 × 390. The [browser regression](../../../../test/visual/desk-scene.spec.js) exercises a single touch and a pinch, turns both ways and checks fresh input. A mobile toolbar changing the height alone keeps the gesture. This is synthetic touch input in Chromium with a real viewport resize. Hardware rotation still needs a phone.

In Walk, late cursor capture can arrive after exit, on a later visit or after a dialog closes. [Fifteen delayed input cases](../../../../test/walk-lens.test.mjs) failed before the fix. The Walk session now requires an active request, including when the browser falls back to standard mouse movement. The browser can also report the last movement of a drag only when the visitor lifts a finger or releases the mouse. Both cases lost the end of the turn. A mouse drag could capture the pointer as if it had been a click. A regression with a 110-pixel swipe now finishes at the same angle in both event sequences. A five-pixel tap, cancellation or loss of capture adds no turn.

The older entry point and the current controller resolve to the same Walk implementation.
