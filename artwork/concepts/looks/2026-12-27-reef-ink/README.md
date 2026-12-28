# Diving in five inks

December 27, 2026 · U1, L10

The same stretch of water at one, three and eight metres. Above, the old print put a strip of coast on a blank sheet all the way down. Below, follow the leaves to the sand and look for a silver fish between the stalks.

![Before and after at one, three and eight metres in the afternoon](reef.webp)

## Where the wave breaks

The old screen read the surfaces of the house. It missed the transparent water and much of what the swimmer sees through it. Now the water pulls a second image up the page as the crest reaches the eye. Each spot still gets just one ink or paper. The new image reads the light that reaches the swimmer. Near the surface the yellow tips of the kelp stand out. Deeper down the fish catch the light against an almost black sea.

![Eight stages of a crossing, from 21 cm above the wave to 21 cm below](crossing.webp)

At 7:10 pm the same yellow that picks out a lamp in the house catches a fish. The last column looks straight up.

![Before and after at three metres, eight metres and looking back up through the water at dusk](evening.webp)

## Two thumbs

Move and Look used to sit below the sticks in white. On white paper they almost disappeared. Now each rests in the middle of its own patch of paper and yields to a thumb while steering.

![Before, after and both sticks held, followed by the view in landscape](hands.webp)

## Checks

- 23 fixed views in Chromium at 1 pm and 7:10 pm. All five dry comparisons, including the return at both hours, matched pixel for pixel. For each view, all 250,240 pixels before edge smoothing matched an ink or paper within one display value per channel.
- The structure draw stopped through the dive and resumed on return. At full coverage the print samples the lit frame once per pixel. It previously read up to eight samples and needed a second draw of the scene.
- At 390 × 884, two simultaneous touches steered, released, then Dive and Surface took the swimmer down and back. The sticks cleared the caption and Dive in seven looks at 390 × 884, 320 × 640, 844 × 390 and 568 × 320. This checks emulated touch. Timing and handling on a physical phone still need a visit.

The local study in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-reef-ink/` keeps the four print trials, camera pins, plate counts and touch replay. The comparison started at `409f7d05c` with the unchanged print modules from `191c95c56`. Use `fourth` for the print and `actual` for the screen rotations.
