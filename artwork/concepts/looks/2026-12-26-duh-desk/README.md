# Duh on the desk

## Which companion?

December 26, 2026. Sirui meant “the little moving dot scene, like DUH scene, like the little robot we put on the website.” He also said “the ice cube look too cartoonish.” The [earlier dog study](../2026-12-26-cream-and-ice/README.md) and its [retired drawings](retired/puppy.mjs) and [visit](retired/puppy-visit.mjs) stay in the archive.

## What to try

Open the record, choose an iced drink, then lift the shark mug. Drag Duh into the spill. Throw across the desk to scatter the cubes, or towards the front to send one over the edge. With Duh focused, T rolls through the pool. Click Duh or press Escape to call him back. With reduced motion the wet pose stays still until recalled.

![Duh leaves the page, rolls through coffee and sends a cube tumbling past the paper before shaking off the drink](front.webp)

The same captured grab turns into a shaded shell. The two eyes roll with it. The contact sheet samples a front throw using the desk’s fixed advance control. The pale path is the thin spot in the coffee left where Duh passed.

![Two iced drinks, each in the mug and on the desk. Original cubes above, refracting cubes below](ice.webp)

![A touch throw at phone width](touch.webp)

![One wet pose at rest with the seven different kinds of ink, light and paper](looks.webp)

With motion reduced, the first version left the old face in place after a change of look. The desk now repaints the shell when the time or look changes. This comparison kept the five cubes, the amount of drink on Duh and the volume on the desk unchanged.

## What changed

My reading of the first comparison was that the bright white bevel stayed the same whichever drink the cube was in. The new shader samples the room and bends a ray through the ice. The changing path length reveals a split and trapped air. This approximates transmission at a few pixels per face. A wet cube carries some colour past the lip, where its contact shadow ends. We account for ice that leaves the desk separately from the water that melts onto it.

Duh pushes liquid aside. Only free liquid transfers to the shell. Nine little beads share what came away, including the meltwater fraction. Returning early drains the rest. A quiet ice sound or a drip marks the first contact. There is no sound for each bead. The offline ice sample peaked at −51.5 dBFS, with a 3.7 ms attack. A listening review is still open.

![Paired CPU frame times for preparing the grid when the first drop lands or while it is falling](contact.webp)

The paper grid can be prepared while the drink is in flight. In [four paired pours](contact.csv), the median time on the main thread for the first wet frame went from 16.6 to 10.45 ms. Preparation came 13 frames earlier. The heaviest frame before contact went from a median of 2.85 to 6.2 ms. After contact, the next 95 frames averaged 1.50 to 1.74 ms in the new runs. Some frames still took longer than 2 ms. These measurements include CPU draw submission and exclude asynchronous GPU work. The grid, solver and shaders were the same in each pair. The laptop and a real pour are still separate checks.

## Where to find the study

On `main`, December 26, alongside `assets/js/home-desk/duh-roll.mjs`, `duh-orb.mjs` and `test/home-desk-roll.test.mjs`. The desktop originals, scripts, unsuccessful trials, audio renders and frame times live under `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-duh-desk/`. The isolated glass and shell studies sit beside them in `2026-12-26-glass-ice` and `2026-12-26-duh-round`.
