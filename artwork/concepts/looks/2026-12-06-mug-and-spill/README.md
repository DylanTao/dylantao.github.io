# The desk mug and the spill, seven rounds (December 6 to 8, 2026)

**What was being decided.** On the homepage desk a mug pours what the hour has left in it and can be spilled. Sirui wanted it to behave like real coffee, December 7: "how fliud is flowing on tbale and also how coffee itneract and difufse in apper", and the mug to be his own plain blue mug with a face of its own. The pictures here are our renders and measurements only; the photographs of his mug stay on the PC.

**Round three, the spill on the page** (pools, soaking into paper, crossing a card edge):

![Spill round three](spill-round-3.webp)

**The drip** off the desk's lip:

![Drip frames](drip.webp)

**Round five, with the builder's own critique beside the frame** (what a photograph of spilled coffee on a white desk would show, and the three giveaways that remained):

![Spill round five and its notes](spill-round-5-notes.webp)

**The shark** (December 7): Sirui read the first face, a seal pup, as a dog and asked for a little shark; then for "a cool shark face" from the front and a big mouth with teeth underneath. By day and by night:

![The shark mug, day and night](shark-day-and-night.webp)

**Round seven**, the simulation before and after (box loops, a Courant limit) at 3, 8 and 60 seconds, and round six beside round seven:

![Round seven, before and after the simulation change](round-7-simulation.webp)

![Round six and round seven](round-6-and-7.webp)

**What was learned.** The thin-film model had physical targets from the start (a puddle about 2.4 mm deep, an edge that advances in lobes, wicking by the square root of time with the brown lagging the water, drops by Tate's law, a stain that dries), but each round's pictures showed what still gave it away: a flat dark shape with a halo, a blobby outline, then a pool that mirrored bright page shapes as white holes. Round seven brought those holes from 12% of pool pixels to 0% at noon, drew the spill only when it changes (8.2 ms to about 3 ms a callback at 4x CPU throttle, against a 2 ms target) and stopped the loop once the pool sleeps.

Merged in `d91d0fbfd` (mug rebuilt and first spill), `7c6cfc8c4`, `de8af686e` and `180bfeac7` (the shark), `794c14016` (round seven). Full-size originals: `C:/dev/site-takeover-worktrees/tools/out/mug-spill/` (351 pictures, rounds one to five), `mug-form/`, `mug-shark/`, `mug-round7/` (654 pictures, glaze studies in `glaze/`, and the frame-cost benches `bench*.log`, `cost-*.log`).
