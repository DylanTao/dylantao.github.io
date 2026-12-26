# A pencil line through the wave

On December 25 Sirui asked for fewer shortcuts in the drawn worlds. In Graphite noir, could a swimmer see the line move up the page and still make out the fish below?

## What changed at the eye

![The earlier drawing at one metre barely shows the kelp against the paper](shallow-before.png)
![The pencil follows the fronds and the light falling between them](shallow.png)
![The wave rises across the drawing as the eye enters the water](wave30.png)
![At eight metres the fish catch chalk against the dark paper](night-deep.png)

The pencil used to follow the normals and distances of solid objects. The film crossing the eye, kelp blades, light patterns and moving fish are in the lit frame. In the first study the underwater night views were black.

The drawing now follows the same signed depth as the swimmer. As the eye approaches from 25 cm to 6 cm above the displaced wave, the solid drawing gives way to the contours of the lit frame. This keeps the same line on both sides of the crossing. The pencil compares a sample with four neighbours. Two colours can give a clear edge even when their brightness matches. The light in the water sets the pressure of the pencil. At night the chalk catches the highlights and leaves deep water close to bare paper.

In my first pass the cross-hatch covered the open water like mesh and wound into rings when looking straight up. I kept the nib spacing on the sheet, bent the strokes with the light and concentrated the second stroke around fronds and contours. The surface still uses the [existing analytic film](../../coastal-home/2026-12-24-dive/README.md). No second camera draws what lies beyond the wave.

## What I checked

The numbers are the 95th percentile minus the 5th percentile of 8-bit luma within the central 70% of each axis. This catches a drawing disappearing into the page. The pictures show what the marks describe.

| Eye position                       | Earlier drawing | New drawing |
| ---------------------------------- | --------------- | ----------- |
| Day, 3 cm above and below          | 10, 5           | 32, 40      |
| Day, one, three and eight metres   | 5, 4, 8         | 78, 56, 35  |
| Night, 3 cm above and below        | 0, 0            | 62, 48      |
| Night, one, three and eight metres | 0, 0, 0         | 85, 54, 29  |

All 21 views had equal red, green and blue values throughout the drawing. From 3 cm above the surface to the upward view at three metres the count of structure draws held at 26 by day and 32 by night. It resumed when the eye returned to the shelf. The final shader uses five samples per submerged pixel and at most twelve where the two drawings briefly overlap. This measures a saved scene draw. Continuous frame timing and a physical phone are still open.

The [responsive check](../../coastal-home/2026-12-25-gate/screens.cjs) showed a nonblank canvas and no horizontal overflow at widths of 1440, 1280, 768 and 390 CSS pixels. At the largest size, dragging changed 47.5% of the study pixels and zooming changed 36.5%. Chromium reported no page or console errors.

## Repeat the study

From the repository root, with the Docker preview running at `http://127.0.0.1:8080/`, run

```powershell
$d = "artwork/concepts/looks/2026-12-25-pencil-dive"
node "$d/study.cjs" base --baseline
node "$d/study.cjs" chosen --screens
```

The first run serves the earlier drawing and water modules at `14c93de86`. The second uses the current worktree. The lab pins the arrival avatar, reuses the [dive camera](../../coastal-home/2026-12-24-dive/positions.json) and takes stills with reduced motion at 13:00 and 19:10 Pacific. The sheet changes from the page’s daylight paper to its evening paper.

Branch `work/pencil-dive-1225`. The original PNG files, probe and measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-pencil-dive/`.
