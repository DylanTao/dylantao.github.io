# Where the shirt catches

Try a pull-up before baking any more cloth. At the keyboard the sleeve moves very little. At the bar I can compare a hanging arm with the same arm bent, then watch whether the cuff settles back as the arm straightens. The gym poses each figure at the bar with [the lift rig](../../../../assets/js/home-scene/lift-rig.mjs). Playing the pull-up animation stored in the figure would test a different motion.

I counted the edges of the shirt that pass through the arm. Each edge counts once, even when it enters and leaves the skin. The [measurements](actions.csv) cover nine poses from each of 14 animation clips and six lifts on each of the five figures. That makes 900 samples. The largest change during one lift came from the pull-up. The table gives the average range across the five figures, taking the highest count minus the lowest for each figure first.

| Movement                        | Change in edges crossing the arm |
| ------------------------------- | -------------------------------: |
| Pull-up                         |                              447 |
| Overhead press                  |                              358 |
| Dip                             |                              319 |
| Curl                            |                              241 |
| Front squat                     |                             18.8 |
| Back squat                      |                             18.8 |
| Typing, from the animation clip |                                0 |

The front squat had as many as 800 crossings on one figure, but most persisted throughout the lift. A static fit could help there. On the lizard I counted 12 crossing edges in the hang, 511 with the chin up and 12 back in the hang. Three checks make the pull-up worth trying.

- Across the five figures, 1,941 of 2,245 crossing edges at the top started within 12 cm of an elbow in the rest pose. A strip high on the sleeve misses most of them.
- Shortening each edge by half a millimetre at each end still left 1,996 crossings.
- The search through bounding boxes matched an exhaustive triangle check for all 20,792 sleeve edges on the lizard at both the hang and the top.

Start with a correction around the cuff that follows the bend of the elbow. Keep the grip, body, equipment and existing shirt as controls. Compare the rise, hold and return from a visitor's view before spending any of the first scene's download budget.

## Repeat

From the site root, run the [CPU probe](shoulder.mjs) in PowerShell. The optional second argument after `8` is a single figure ID, such as `lizard`.

```powershell
node artwork/concepts/coastal-home/2026-12-29-shoulder/shoulder.mjs 8 | Set-Content -Encoding ascii "$env:TEMP/sleeves.csv"
```

The clip samples run from frame 0 through 96 at 24 fps. The rig samples use eight equal intervals of a repetition, with phase 1 wrapping to the start. Each uses the gym station, the idle clip at time zero and full lift weight. This leaves out transitions, secondary movements and camera effects.

The probe decodes each delivered GLB. It uses both cloth layers, including the inside of the sleeve, and the largest skin mesh. Every corner of a tested triangle has an upper arm or forearm as its strongest bone. Each tested edge belongs to at least one such shirt triangle. The left count uses the nearer elbow by bone name in the rest pose. Stretch and compression count edges longer than 3 mm at rest whose length changes by more than half. Maximum gain measures the greatest increase in that same set in millimetres.

Counts can vary with mesh density. This measures intersections across sampled poses. It misses contacts wholly inside a triangle or between samples, and cannot tell which contacts a visitor sees. No garment, animation or site code changed in this test.
