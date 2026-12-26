# One light at a time

![Only the sun lights the books and the mug](sun.png)
![The same view under ambient light](ambient.png)

The first comparison changed the room's exposure along with the contact shadows. The direct-light control was using the exterior view. That skipped the lift in the darkest part of the interior image. The darkest pixels on the book, mug and sphere made the difference easy to miss.

Both controls now use the same interior exposure, geometry and light. Only the material's contact switch differs. At 392 × 326 pixels, the old control differed from the horizon view in 3,957 pixels under the sun alone, with a maximum channel difference of 23 out of 255. The corrected pair matches exactly. With ambient light alone the difference covers 56,310 pixels. Reading the canvas and comparing the browser captures gave the same counts.

The [study](http://localhost:8080/assets/js/home-scene/contact-lab.html) and [native renderer tests](../../../../test/coastal-contact-rendering.test.mjs) use the same scene. The test still requires a maximum difference of zero in direct light.

The wider check also found three duplicate module requests after the cloth and lift changes. The duvet and curtains now import the same solver, both curtain systems import the same hardware and the thermal view and room import the same lighting module. The 176-module controller tree passes the [single URL check](../../../../test/coastal-module-custody.test.mjs). Rebuilding the static lighting cache changed the signature and statistics. The light samples stayed identical.
