# At the shoulder

When the western bird held its wings out to dry, I could see a square cut at each shoulder. In the [middle version](inset.patch) I tucked the inside edge into the chest. It closed the gap. The brown feathers still ended abruptly, like the cuff of a sleeve. On the right, the wing tapers toward the hand and the bronze colour fades into charcoal.

![Two views of the original cut, the inset root alone and the final taper.](wings.webp)

The [skin check](measurements.json) follows four birds through seven poses each. Of 672 sampled points on the inside edges, 358 had been outside the breast. All were inside in the last version. The smallest overlap at the outer joint measured 4.47 mm. All 2,496 other coat vertices, the feet and the rest pose matched the original at the precision of the check. The largest change in the bounding box was 3.93 mm.

[Rebuilding the whole bird](drift.json) in Blender 4.5.9 shifted 54 torso points by up to 8.34 mm even with the old recipe. I transferred just the inner wings from the new build into the original scene. The local Blender warned about the newer source file. Repeating the transfer produced the same 31,712-byte GLB.

## Replay

Use the original scene and GLB from `86389c67c8` and build the updated recipe in a separate scratch copy. Run the command at the head of [transfer.py](transfer.py) with the original scene, rebuilt scene and a fresh output folder. Then run `node <folder>/measure.mjs . <old.glb> <new.glb> <report.json>` from the site root.

[The browser capture](bird.cjs) takes an output directory. Set `BIRD` to a candidate GLB path to compare versions without touching the running site. Otherwise it loads the delivered asset. Use the [same setup](../README.md) and set `VIEWS=west,right,east,pair,strand`. The middle trial patch applies to the final recipe in a scratch copy. The image uses `python <folder>/compare.py <original> <inset> <taper>`.
