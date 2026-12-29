# One copper line above the fire

December 29, 2026 · `work/loggia-1229` · [The terrace drawing](../2026-11-19/listening-loggia-and-lift-02.png) · [The turn from the lift](../2026-12-28-upper-turn/README.md)

At the doorway the copper above the bench looked like a dashed line against the water. Walking closer showed daylight through the rail.

![The finished copper rail wraps around the bench below the horizon at 4:50 pm.](terrace.webp)

![The same corner before and after the repair. At 3:04 pm the sea was visible through nine gaps in the original copper. The lower row shows the same view at 4:50 pm.](corner.webp)

The [glass panels](../../../../bin/coastal_listening_loggia.py) stop 9 mm short of each corner. The copper on top stopped there too. That left nine gaps around the bend and one more at the diagonal return.

![Top, six of the gaps in the curved rail at left and the fitted joints at right. Below, the single open corner on the return and the same corner closed.](joints.webp)

## Fitting the bend

I kept the glass joints and cut each pair of copper ends to meet halfway through the turn. The cap follows the ten short straight panels around the 660 mm radius. The tube stays 22 mm across. Its highest point stays at 947 mm, below the sea horizon from the doorway.

The [fitting](../../../../assets/js/home-scene/deferred/listening-seat.mjs) runs once as the listening room detail arrives. The source model is unchanged. A change in the cut ends leaves the new model as delivered. The fitted cap uses the same mesh and copper finish. Taking out the hidden ends leaves 344 triangles from the original 504. Draw counts for the entire visit varied while the rooms loaded.

The [native check](../../../../test/listening-seat.test.mjs) sends 41 vertical rays across each joint at half-millimetre intervals. Before fitting, between 35 and 39 rays at each joint missed the rail completely. Afterwards all 410 met the crown. All 516 edges have exactly two faces, and the eight ends over the posts keep their original positions. The fitted vertices retain their baked colours. The rebuilt diffuse calculation took 748,223 triangles, 160 fewer than before.

## Matching the views

The browser views use Photoreal on November 19 in La Jolla. In Walk the doorway position is (−10.875, 0.001, −10.04), yaw 2.52 and pitch −0.34 radians. The upper close-up looks from (−9.46, 1.06, −11.27) toward (−8.61, 0.936, −12.06). The lower one looks from (−11.40, 1.07, −11.54) toward (−11.67, 0.936, −12.25). Both use a 24° vertical field of view.

Run `node --test test/listening-seat.test.mjs` for the measurements. The full views and capture script are in the local `2026-12-29-loggia-rail` study. The four viewport checks used Chromium on a Windows PC with an RTX 3080 Ti.
