# Across the ledge

The rock under the western cormorant looked like two blocks pushed together. A blue triangle continued across the side facing the pool. Both sandstone materials had the same vertex positions and colours along the joint. Their base tints disagreed.

![Same eye positions before and after matching the sandstone. Top to bottom, the western shade, the sunlit east side and the rock above the pool.](rock.webp)

I matched the pigment across the low ledges and added oblique bands and small worn hollows. At a distance the smaller marks fade first. The texture follows the rock as I walk around it. No extra texture, draw or geometry is needed. The [early shader](trial.txt) gave the top a grain but left the join.

In the [original](original.json) and [delivered](served.json) noon captures all ten standing locations and eye positions matched. The [pixel counts](walk.csv) include moving water, shadows and animals. They tell me where to look, without measuring how convincing the change is. I also walked six of the views at 4:15 pm. The warm light still leaves the shaded side readable. The [wings](wings/README.md) needed a separate change.

## Why keep the shape?

![The material alone on the left and a trial that also rounds the edge on the right.](edges.webp)

[Ten edge splits](flanks/README.md) added twenty triangles. They kept the standing height of 74,482 samples but changed forty lower intervals in the collision field. The side-by-side views hardly differ at the edge. I kept the original supports.

## Replay

From the site root, set `NODE_PATH` to the absolute path of `node_modules`. With the local site on port 8080 run `node <folder>/views.cjs <work>/served` into a fresh directory. For the matching baseline use the site at `86389c67c8` and `<work>/original`. These two recordings predate the shoulder transfer. Set `PM=1` for the afternoon. Omit it for noon.

To reproduce the side test, capture the same noon views as `third`. For `round`, supply `ROCK` with the absolute path of a scratch copy of `north-cap.mjs` containing [wearRoosts](flanks/worn.mjs). Call it with the root once after `fitPoolRims` and before returning that result. The capture script serves this temporary module to its own page only. Run `python <folder>/compare.py <work>` to make the comparisons.
