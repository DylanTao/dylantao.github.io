# Six materials at a time

Windows PC, December 26. W2 and W6. A study at one in the afternoon and the bath at 20:10.

![The two still views reproduced after the change, with a reader at the desk and steam above the bath](rooms.png)

The first study pass was meant to send six materials to the renderer at a time. One batch contained **435**. The house started compiling while the furniture was on its way. The list of objects was frozen, but Three walked the live room. Every chair or shelf added after the first count could join every later batch.

The opening pass now reads the current objects each time, records each new material once and restores the original bindings before yielding. It adds work only while going through the original list. Further arrivals wait for the final full check. A regression test attaches 18 materials, including one on a mesh with a shared array. Before the fix the three batches contained 6, 24 and 21 materials. The test now checks the limit, original order, the shared array, the render target, forward progress and a later mesh that must reach the final pass.

## What the browser did

Five pairs in fresh Chromium processes, on the RTX 3080 Ti with D3D11 and 20 logical processors. The two columns of times measure different things. The first runs from pressing 3D until the room is ready. The second is the longest main thread task during that wait.

| Visit                         | Ready before → after | Longest task before → after | First pass material submissions before → after |
| ----------------------------- | -------------------: | --------------------------: | ---------------------------------------------: |
| Study, moving                 |    17.482 → 17.132 s |                552 → 576 ms |                                   34,199 → 910 |
| Bath, still                   |    17.566 → 17.432 s |                629 → 622 ms |                                   33,807 → 906 |
| Study, moving, reversed order |    17.043 → 16.688 s |              1,211 → 561 ms |                                   34,119 → 910 |
| Bath, still, phone width      |    16.530 → 16.509 s |                574 → 555 ms |                                   33,843 → 906 |
| Study, still                  |    16.757 → 16.226 s |                843 → 592 ms |                                   34,119 → 910 |

Submissions count the materials returned by each batch, including repeats. They are neither GPU draws nor distinct shader programs. The old first pass saw two temporary materials that the final pass no longer used. Compare the finished rooms. Both versions linked 140 programs for the study and 139 for the bath. Every visit restored the light cache, completed the steam simulation and prepared the mirrors. The three still pairs matched byte for byte. The two moving visits had different animation phases.

The median paired saving was 350 ms. The smallest saving was 21 ms and one longest task grew by 24 ms. This is one machine. It still takes more than 16 seconds to open the room. The phone comparison changed only the viewport.

## Trials

- Raising the limit from ten to fourteen outstanding programs on its own shifted some of the wait to the end. It left the batch error intact.
- Hiding new materials until the final pass moved more than three seconds of waiting there in both test rooms. Adding those materials to the queue as they arrived kept the work moving.
- With the corrected batches, fourteen outstanding programs opened the room earlier in three of four comparisons against ten. Only the opening pass on machines reporting at least twenty logical processors gets the extra capacity. The final pass, visits to other rooms and machines with fewer processors keep their old limit. A local scheduled task overlapped some trials. Recheck on a quieter machine before making a broader timing claim.

[Repeat the comparison](paired.cjs) from the site root. The compiled control is `assets/js/home-scene/program-warmup.mjs` served from `13ec84842`. Save it as `.jekyll-cache/visual-qa/compiler/before.mjs` before rebuilding the local preview on port 8080. Run the script with Node and these arguments in order.

```text
before-study-A after-study-A after-bath-plain-B before-bath-plain-B
after-study-C before-study-C before-phone-bath-plain-D after-phone-bath-plain-D
after-study-plain-E before-study-plain-E
```

The script substitutes only the compiled queue and observes the same controller in both cases. The exact counts apply to this version of the house. It compares the saved PNGs for the three pairs marked `plain`. Add `--compare` to check the existing results without opening another browser.

## The pattern over the sea

![Six crops of the afternoon horizon. The middle right crop loses the diagonal grid and gains bands.](sea.png)

The camera is at the height of someone looking out from the upper floor at 15:42 on December 6. The cutaway exposes the horizon. This isolates the air over the water. The view on foot with the arch in frame still needs a check.

Read across each row.

1. The ordinary picture and a change to the curtain coverage. The two full canvases matched at both angles.
2. Bypassing the air's shadow lookup kept the diagonal marks. Moving every sample to the middle of its interval removed them, with horizontal bands in their place.
3. Turning off the volumetric pass and turning off haze altogether each changed the light on the sea. Neither is a suitable fix.

[Repeat the six views](horizon.cjs) with Node and the arguments `control sheer=coverage shadow-off midpoint light-air=0 haze=0`. Each visit uses two fixed viewpoints at 1280 × 730. The crops above are 494 × 142 pixels at (522, 222) in the first view. The shadow and midpoint tests change a shader only in the test browser. The site retains its full lighting.

Two follow-ups varied the offset from step to step along each ray. The diagonal pattern persisted. Randomizing the offset across pixels replaced the pattern with conspicuous blocks on the water. Reducing that variation left bands. Keep these as controls. The next experiment should reduce the error within each interval and keep the near edge of the cliff sharp. Check a moving view for shimmer as well as a still image.

## From the measurements to the project page

![One paired visit measured in material submissions and seconds](wait.png)

A visitor waits in seconds. Cutting material submissions from 34,199 to 910 looks dramatic until the times sit beside them. The first picture arrived only 0.35 seconds sooner. The [Graphics Lab](/projects/graphics-performance/#startup-title) now separates this December test from October’s experiment and links to the five pairs. Before the [shared reading grid](../../journal/2026-12-26-projects/README.md), the comparison followed the text measure at 608, 597, 563 and 360 pixels in both themes. The large-screen column now measures about 703 pixels. The earlier chart and its download still work.
