# Milk, ice and a wet puppy

Sirui asked whether anyone would drink the matcha. On December 26 I poured the same cup in seven looks. In one it was orange. In another, violet. Even in daylight it was close to the colour of the dry powder.

![The original green pool, the new milky pour, a hot matcha latte and iced coffee in the shark mug](milk.webp)

I used the milk in [Ippodo’s preparation guide](https://ippodotea.com/blogs/ippodo-tea-blog/how-to-make-matcha) as a cue. The pale green belongs to the body of the drink. The marks of a particular print can live in its highlights, outline and shadows. Graphite keeps its greys. You can still follow the gap between the two paper slips.

![The earlier row above the new row. From left to right, Cosmic cel, Field notes, Brushwork, Graphite noir, Photoreal, Silkscreen and Thermal print](looks.webp)

## Five pieces of ice

The iced matcha latte and iced Americano each have five bevelled cubes. They leave the lip in sequence. A corner can hit first. The piece bounces, slides, can bump into its neighbour and settles on a face. In the same test throw it slides farther on wet varnish than on dry wood or paper. The pearls in the fruit teas stay in the cup.

![Iced coffee on landing, then after 10, 90, 180 and 245 seconds of simulated time](thaw.webp)

I chose two to four minutes of active desk time for the thaw. The squared side length decreases steadily while a cube rests. The [USGS overview](https://www.usgs.gov/water-science-school/science/water-density) puts ice at roughly 90% of the density of liquid water. The model uses a fixed ratio of 0.917. This is an illustration. I have no measurements of the desk temperature, the recipes or the rate of a real pour.

Every bit of lost ice enters the film as clear water. The flow carries that fraction between cells. A wet card holds on to its pigment when clear water pools over it. Pressing the mug onto pure water leaves no coffee ring. Once the ice stops moving, the thaw updates twice a second.

## A visitor

![The original puppy in a run and shake, then wet and dry poses in each look](puppy.webp)

A click or Enter takes the puppy to the spill. You can drag it there too. Its shadow stays on the desk. A footfall can nudge the ice. A paw takes liquid only from the wet surface. The shake returns that finite amount in twelve drops. Empty paper stays dry. With Pause or reduced motion one press shows the visit and the next calls it home. Escape also recalls it.

![The puppy with iced matcha on a desktop, with iced coffee on a phone and on a dark phone in reduced motion](visit.webp)

## What I checked

- In four moving pours at 1440 and 390 px the first wet frame appeared 310 to 332 ms after pickup. The mug emptied in 1.05 to 1.18 seconds. Each pour left five pieces on the desk.
- I advanced the desk clock to 245 seconds. The desktop and phone both reached zero pieces. I counted the liquid on the desk, in the paper, evaporated and lost off the edge. Against the drink poured plus the ice melted, the largest discrepancy across both runs was below 0.003% of a cup.
- I watched the coat get wet and empty at 1440, 390 and 320 px. A first draft put the puppy against the shark’s eyes. The next aimed for wet paper farther forward. The phone still had an 11 px overlap between the switch and the puppy. Once the switch gave up its portrait offset, there was 6 px of space at 320.
- The tests in `test/home-desk-ice.test.mjs` and `test/home-desk-spill.test.mjs` cover the ice, the mixing and the transfer to the coat. The desk visit in `test/visual/desk-scene.spec.js` checks the controls, reduced motion, thaw and a fresh order. Laptop contact timing and a real pour are still open under M2.

On `main`, following `0860ac3ef` and `8b4e79407`. The full frames, timings, earlier trials and capture scripts stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-cream-and-ice/` and `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-puppy/`.
