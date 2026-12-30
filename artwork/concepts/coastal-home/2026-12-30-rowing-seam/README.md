# Where the shirt meets the seat

The original torso tipped forward while the waistband stayed on the seat. The back of the shirt could lift more than 3 cm clear. The two left crops show the original fit at the rowing station. On the right, a little of the spine's influence passes to the hips near the hem. The seat, stroke and tail keep their motion.

![Two rowing views with the original shirt on the left and fitted shirt on the right](hem.jpg)

We checked seventeen cuts on each side of the body at 121 points through a stroke for each of five avatars. The revised fit held 1–5 cm of overlap in all 20,570 measurements. The first attempt moved only points attached to the spine. One edge stretched 4.62 times. Blending the mixed weights too brought the maximum below 1.5 times. The walking figure and other stations keep the source shirt.

The [intersection audit](crossings.csv) counts mean intersecting triangle pairs per pose, separate from the vertical overlap. It found zero at the waistband after the change. Total shirt and pants contacts fell by 43%. Raised thighs still touch the front of the shirt. That subset rose by 8.3%, most on the narrowest figure. The broad lighter patch on the back appears in both views.

Run `node --test test/rowing-waist.test.mjs` and `node artwork/concepts/coastal-home/2026-12-30-rowing-seam/crossings.mjs` from the repository root. The latter checks the [current stroke](../2026-12-30-rowing-finish/README.md) or writes a fresh CSV to a supplied file path. Run it at commit `8213397ca0` to reproduce the table here with the longer slide. With Chromium and the site on port 8080, `node artwork/concepts/coastal-home/2026-12-30-rowing-seam/coast.cjs <new-directory>` records the real station with a fixed arrival figure and late light. Repeat with `FIGURE=rick-and-morty` for the second fit. The first captures used a4a671fa94. Both comparison captures served the revised lift rig to the same scene.
