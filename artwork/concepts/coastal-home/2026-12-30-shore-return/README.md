# The opening above the beach steps

A triangle of sky followed me as I looked up from the beach. The sand below seemed to run through the same stone.

![Looking up and walking in. Left, the original opening. Middle, the first repair. Right, the finished arch. The last row enlarges the same joint four times.](arch.webp)

I first ran the wall back 40 cm. That kept the sand out. At eye level the curve was still floating above its support. A [second comparison](joint/README.md) moved the seaward stone back a total of 69 cm and brought both supports up 65 mm. The 537 vertices of the curved roof stayed where they were. No new triangles, lights or draw calls.

In the 1024 × 640 view the short repair still exposed 173 pixels of sky through the joint. The finished joint exposed none. I also looked back at night. The darker arch behind the opening is a turn in the passage, and the light on the left still marks the steps.

## Walk

Nine rays from the lift retained at least ten metres of ocean clearance through the glass. Eighty round trips passed at the two water levels. Of 1,914 sampled standing points, two on the rocks outside moved, by 15.3 and 21.6 cm. I could still reach the pool approach from both original positions and both replacements. See [the field and sightline checks](joint/README.md).

## Repeat

The [comparison script](compare.py) takes three paths. The first is a folder containing `served` from the [previous Walk capture](../2026-12-30-landing/README.md) with the step finish at `8a866bb188`. The second contains `served` for the first return and `final` for the finished one, using the same cameras. The third is a new output folder. The script checks that the [Walk eyes](views.json) agree before cutting the three views directly from the PNGs.

The [first return](short.patch) applies to the finished `north-cap.mjs` in a scratch checkout. For a temporary comparison use the Walk capture script’s `ROCK` environment variable to supply that file. The [authored dimensions check](authored.py) reads the two block calls in the Blender builder. Run `python authored.py` from the repository root with the path to this script. It compares the block corners with the bounds of the two connected uprights in the loaded glTF. The maximum difference was 0.071 mm. The site adjusts the current shell when it loads. A future export includes the corrected dimensions directly. The builder check skips Blender’s bevel operation and does not create a new GLB.

## First attempt, 40 cm

Through the closed lower gates, three rays into the dark area meet a real bronze pit floor 191 mm below the landing. Bring the car down and the same rays meet its walnut floor. The smaller arch seen on the left from the beach belongs to the vault around the corner. Both details stay.

The sky and sand on the right showed through a short jamb. The upright stopped at x −11.94 m, while the crown reached −12.18 m. At z −13.62 and y −6.70 the rock recedes to x −12.3177 m. A 32 cm return would stop 58 mm short at this section. A 40 cm return reaches x −12.34 m, placing the stone 22 mm into the bank. Farther seaward and higher up, the rock continues to slope away naturally. The change seats the inside edge without filling the whole opening.

### Sightlines

[The camera rays and sections](section.json) use the delivered GLBs and the 1024 by 640 Walk views `gate`, `arch` and `in` at 62° vertical field of view. The check looks through glass to the first other surface. Two upper sky samples and three lower and upper samples from the approach now meet the correct shoulder. The two rays around the corner still meet the lower vault.

The ocean remains visible along nine horizontal rays from the car. At the top, midpoint and bottom of its travel, three eyes spaced 9 cm apart at standing height have 10 m of direct clearance toward the sea. This tests the authored opening. It does not measure reflections or rendered brightness.

### Walking through the arch

[The Walk test](return.json) compares the original and adjusted fields. It samples three positions per axis per cell in the local rectangle from x −13.6 to −10.8 and z −14.6 to −12.2 m, querying a stand at −6.6 m with 50 cm vertical tolerance and no lateral search.

Eight columns changed. Of 1,914 original standing samples, 1,912 kept the exact foot height. Two exterior positions beside the longer jamb need a new centre. The ordinary 60 cm placement search finds stands 15.3 and 21.6 cm away. Starting from either original point or either replacement, the capsule can walk to (−11.8, −14.5) and on to the west pool approach (−11.8, −16.4) with no blocked steps.

All 80 trips from sand to gate, up in the lift and back to the sand passed. The test covers 15, 30, 60 and 120 Hz, walking and running, five approach offsets within 25 cm of centre, and flat water at −7.35 and −6.85 m. These water levels test clearance and do not simulate breaking waves. The largest step was 119.82 mm. Neither the landing nor the two steps changed.

### Reproduce the first attempt

From the repository root, set `$dir` to this folder and run the following commands.

```powershell
node "$dir/section.mjs"
node "$dir/return.mjs"
```

These scripts replay the 40 cm trial independently. Use the [joint checks](joint/README.md) against the final site.
