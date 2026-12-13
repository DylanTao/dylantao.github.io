# Nine drawings for the arrival

The October cache on the Windows laptop had no entrance view and no point for it on the map. Its eight other drawings disagreed with the shipped ones. We kept those passes locally, captured all nine views at 1344 × 832 and traced the lines again. The entrance now picks up the new planting.

The first trace made the largest download 991 bytes heavier. On smoothed curves the pen can skip points within 0.6 capture pixels, up from 0.45. This leaves the straight architectural edges on their existing path. The coast and largest destination together fell from **78,015 to 76,006 bytes** with Node's default gzip. A visit loads only the coast and its destination.

## What stayed legible

The left half of each drawing is the previous version. The right half is the new one. These are line comparisons, without the animated pen.

![The house and its cut through the cliff](outside.png)

![The entrance with a new line of plants beyond the door](entrance.png)

![The study, with shelves and the edge of the spiral stair](study.png)

[The old index and eight drawings](previous/) are here for comparison. Run `node artwork/concepts/coastal-home/2026-12-13-sketch/compare.cjs` to draw all nine pairs into `.jekyll-cache/visual-qa/sketch-pairs`.

## Repeating the check

On a machine with the captured passes, `node bin/build_loading_sketch.cjs --check` verifies the committed files. It checks the map and pass sizes before tracing. With a local preview running, `--capture-only` refreshes the local inputs without replacing the drawings. A new capture on a different GPU can differ. Compare the lines and the first-scene transfer budget before adopting it.
