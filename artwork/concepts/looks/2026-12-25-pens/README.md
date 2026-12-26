# Seven ways to draw the way in

On December 25 Sirui asked for “different load animation”. In the earlier drawing the nib changed with the look, while the same work produced the same length of line at each sample. At noon the long graphite overlap showed two sinks and two tables for part of the walk to the counter.

[Watch all seven pens together](pens.webm)

## The pen follows the work

The film uses the same coast and kitchen and the same simulated progress for all seven drawings. Each starts with the house complete and the coast at 70%. The kitchen starts at 1.4 seconds. At 2.8 seconds the drawing finishes its last lines. The film reads across the first row, then the second, in the order below. The numbers are fractions of the total line length on the coast drawing.

| Look          | Ink at 180 ms | What moves                                                             | Drawing clears after the first frame |
| ------------- | ------------: | ---------------------------------------------------------------------- | -----------------------------------: |
| Photoreal     |         24.5% | The original steady line and spring                                    |                             1,380 ms |
| Cosmic cel    |         44.5% | Twelve holds a second, then the colour comes in six steps              |                               750 ms |
| Field notes   |         20.5% | A slower outline stays legible as the painted room comes through       |                             1,320 ms |
| Graphite noir |         23.0% | Fine strokes linger on the page as the matching lines appear           |                             3,200 ms |
| Brushwork     |         32.6% | Broad marks first, a lighter hand at the seams                         |                             1,350 ms |
| Thermal print |         29.3% | The line advances quickly and the picture gains strength as it appears |                               970 ms |
| Silkscreen    |         30.9% | The sketch lifts on the first three 240 ms pulls of the live print     |                               720 ms |

In the earlier build, all seven readings at 180 ms were 24.5%. Progress still limits every pen. The sun now fades with the coast, including over the room where it used to hang in mid-air. A changed destination can replace a drawing already in progress. Reduced motion bypasses these holds and transitions. Once the final ink is down and the coast has gone, the drawing stops requesting animation frames.

## Friday at noon

The live preview went from the coast to the kitchen for Late breakfast & coffee. Only the index and the kitchen drawing were requested. The camera looks into the nook in the drawing, then turns to follow Sirui to the counter. The first capture showed that the room was right and the camera angles differed.

![The kitchen pen drawing before the live room arrives](kitchen.png)

![The earlier graphite overlap leaves a second sink on the left and a second table over the chair](overprint.png)

![The revised breakfast handoff shows the table at the right, under the hanging light](breakfast.png)

The two arrival captures are separate visits and the character differs. Compare the fixtures. At 1,025 ms after the first ready sample in the earlier run, both layers were fully opaque. For breakfast only, the pencil now lifts as the picture appears. The two layers share a 120 ms delay and a 480 ms ease. A separate browser check stepped the real CSS transitions. At 240 ms the line and scene opacities were 0.871 and 0.129. At 360 ms both were 0.5. At 480 ms the values were reversed.

The final live run used the worker. The drawing was gone at the first sample after ready, 838 ms later. That gap means the live sample cannot show every intermediate frame. The character could move as soon as the first frame appeared. Both visits ended on the breakfast camera at full opacity with no browser errors.

## Repeat the check

Use the Docker preview at `http://127.0.0.1:8080/`. The comparison film is encoded offline at 24 frames per second. The dry browser run uses the real pen module with a controlled sequence of work. The separate live run opens the house at noon Pacific on October 23 and waits for the real WebGL frame.

```powershell
$d = "artwork/concepts/looks/2026-12-25-pens"
$env:FFMPEG = "$env:LOCALAPPDATA/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe"
node "$d/study.cjs" baseline --baseline
node "$d/study.cjs" cut
node "$d/study.cjs" noon --baseline --live
node "$d/study.cjs" noon-final --live
```

The baseline command loads the three sketch modules at `703933734`. The desktop WebGL check covers Graphite at weekday noon. Other live camera paths, a physical phone and timings on other GPUs remain unmeasured.

Branch `work/pens-1225`. Original images, recordings, measurements and script in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-pens/`.
