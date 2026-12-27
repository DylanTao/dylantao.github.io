# The walk to lunch

December 27, 2026

At two, the [old picture](../2026-12-27-footfall/README.md#the-cut-to-lunch) was already at the table. Sirui was still getting out of the chair.

![Reading at the desk, walking through the passage, stepping down into the nook and eating lunch.](lunch.webp)

These four frames come from a visit to the homepage in Chromium at 1280 × 800. I moved the clock from 1:59:55 to 2:00:04 pm on a Friday in La Jolla and let the usual clock check start the walk. The camera waits at the chair, pans from fixed positions along the aisle and hands the view back at the table. In the second frame the walker still falls into shadow against the wall. Keep this turn for the lighting study.

The old route reached the back of the kitchen and retraced 4.55 m to reach the other side of a 20 cm gap. Joining the paths there saves about eight seconds at the same walking speed. The new path also bends past the range. The longer walks approach the stair beside the lounge. A [geometry check](../../../../test/coastal-journey-camera.test.mjs) sweeps a 48 cm wide box over the new turns against the delivered house and furniture. Its bottom clears the 24 mm gym mat. This measures clearance for the body. It cannot establish where every finger or shoe lands during a turn.

## At the landing

![At the same upper landing, the trial camera looking into a wall and the view along the stair.](landing.webp)

The first trial looked through the back of the stair enclosure. The collision field ended at 15.94 m, before the landing at 19.38 m. Extending the field to 20.14 m adds 1,228,500 cells, bringing the total to 7,265,700 under the existing eight million limit. The moving door leaves have their own bounds. A door across the picture can force a cut even during the last second of a shot.

I sampled fourteen walks at 20 Hz using a field captured from the house. Across 5,220 samples the camera stayed in open cells and the face ray stayed clear. In the two walks through the bath, the chest ray met the bath rim in 36 samples. The camera allows a ray to leave that occupied starting cell. The static check cannot tell when a door opens.

The top row compares the same instant on the landing in two trial replays. The lower row comes from a separate visit to the homepage at 8:30 pm. All four samples within 42 cm of the upper doorway and all five at the lower doorway found the doors fully open. In 235 walking samples the camera stayed in unoccupied cells. The short blue curtain at the upper door can still cover the face as the walker goes through.

On this PC, four timed passes after a warm-up gave a 95th percentile of 0.0029 ms for an ordinary camera update and 1.74 ms for a change of viewpoint. That measures the JavaScript calculation on a recorded field in Node. It excludes drawing, field construction and moving door updates.

## A visit to the bedroom

![The closed blind on the old phone visit, the bed on the new visit and the same bed after rotating the phone back.](bedroom.webp)

The bedroom button had replaced the room picture with the standing position for Walk. That position faces the blind. Walk still starts there. A visit now opens on the bed, with a closer fit for a tall screen. The portrait projection includes the five sleeping figures tested separately at 390 × 1000. Turning the device recomposes an untouched view. Automatic sleep hours keep their exterior picture.

On a phone-sized replay of lunch, scrolling past the canvas and pressing Ctrl+C left the walk running. A left arrow took the view away from the clock and the camera stayed put through arrival.

Captures, trial cameras, measurements, scripts and logs are on the PC under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-sight/`.
