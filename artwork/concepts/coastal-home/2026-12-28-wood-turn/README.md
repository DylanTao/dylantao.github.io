# Where the walnut meets

December 28, 2026 · [A11](../../../../docs/house-drawing-review.md) · [At the upper landing](../2026-12-28-upper-turn/README.md)

The first thing I saw when I stepped out of the lift was a straight line across the back of the speaker. It looked as if the horn had been made in two halves.

![Before and after at the lift and a little further along the counter. On the right the walnut runs across the middle of the curved back.](back.webp)

The texture was mirrored. One side of the join read the start of the image and the other side read the end. The back now goes the full way around the pattern, out and back. The mouth and lip use half a turn of offset instead. This keeps the width of the radial grain.

![The two horns from standing height, then the inside of the rim. The revised grain is on the right.](mouth.webp)

## Same room, same light

The [model packer](../../../../bin/pack_coastal_streamed_models.py) gives the shell its own material with the same image. The texture transform travels with the room file. The [decoded model test](../../../../test/coastal-architecture-finish.test.mjs) checks the joins on all 30 rings inside the two flares, ten at the lips and eight on the backs. The window seat, cabinet dividers and tables still sample their original parts of the board.

The file grew by 440 bytes, 50 with gzip at level six. All 847,580 bytes in the binary chunk are identical. The room loads after the initial view. I took the four pairs of pictures at 3:04 pm from the same foot positions with the same avatar. The number of draw calls and triangles matched at every position.

The first lighting rebuild differed in 154 of the 86,392 bytes in the transport field. That exact field had also appeared in an earlier build. A second rebuild reproduced the previous field byte for byte. I kept the second one. The [contact report](../../../coastal-home/reviews/house-2026-10-24/overlap-audit.json) keeps the same overlap counts.

The local `2026-12-28-wood-turn` archive holds the original room, three alternate mappings, eye positions, full frames and both lighting runs. To check the join, run `node --test test/coastal-architecture-finish.test.mjs` from the repo root.
