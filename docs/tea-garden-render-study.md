# Tea garden in raking light

This is the next [W19 study](todo.md#w19-the-folded-eave-and-the-tea-nook-as-painted-december-11). The RTX desktop can make the reference renders while the laptop remains available for the site. Copy the following brief into the desktop session.

> Work on Sirui Tao’s coastal house. Compare the existing north wall behind the tea cushions with a warm lime plaster finish. Start by reading AGENTS.md, W19 and “Before changing the house's geometry” in docs/todo.md. Keep the Windows laptop as the only writer on main. Use a separate checkout and save the studies on a review branch. Keep earlier attempts.
>
> Match the November 21 painting at artwork/concepts/coastal-home/2026-11-21/folded-eave-and-tea-garden.png against the landing and daylight studies at artwork/concepts/coastal-home/2026-12-11-tea-lantern/ and artwork/concepts/coastal-home/2026-12-11-summer-light/. The camera is at the tea garden landing, yaw 2.10, pitch −0.81 radians, field of view 76°. Use the landing position and projection in the current visitor code. Keep the tray, two cups and the lamp in view.
>
> Work from a copy of artwork/coastal-home/coastal-home.blend. On December 12 the SHA-256 was `ffb611fa823a018b6ff5966a3fb8150bb7f5fa9e45d81753ee0cc376b0346f7b`. If it changed, inspect the intervening work before pinning a new study script. The browser supplies the turned lantern, tea service, maple and raked gravel. Account for that difference in the reference, especially before judging any missing shadow. Use assets/js/home-scene/tea-lantern.mjs and the teaLantern entry in assets/models/home/manifest.json for dimensions and light position.
>
> In Blender 4.5 and Cycles, hold exposure, white balance, camera and planting fixed across each pair. Make a daylight comparison at 3 pm and 5 pm on June 21, and one in the evening at 7:15 pm on December 11, La Jolla time. In the evening compare the broad glow through the paper with the light escaping the open collar. Check the contact under both cups. In daylight record where the dappled light actually falls. A missing shadow is useful evidence.
>
> First vary only the wall material. Then try a folded eave with ribs and a translucent centre as a separate study. Keep the stair head clear, the rain chains connected and the planter intact. Give a recommendation based on the matched pairs. Keep one to five plates and the pinned script in the design journal and identify every proxy used. Report the branch and the object names affected. Leave the live house, export files and light cache unchanged for this comparison.

The browser currently uses one light with an angular falloff. Its transmission value is an artistic setting. The Cycles study should show where that approximation loses the shape of the light before anyone changes the scene or spends the remaining static triangle budget.
