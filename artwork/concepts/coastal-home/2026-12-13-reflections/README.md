# The cup and the mirror

December 13, 2026 · [The house](https://dylantao.github.io/)

The breakfast cup lives in the kitchen file. Before that file arrived the scene looked through the whole house for the cup on every frame. Now it picks out the three pieces as the kitchen comes in and finds the right hand when Sirui’s model loads.

![Sirui holds the cup at the breakfast table while the animation is paused.](breakfast.png)

## When a reflection needs light

The two bathrooms share one reflection target. A mirror needs to know whether the room lights have changed since the last reflection. The rest of the house used to pay for that question on every draw, down to listing which fixtures light each surface.

![The washbasin and the shower reflected in the downstairs bathroom by day.](day.png)

The mirror now asks for the lamp levels once the camera can see it. A test spent sixty frames in the study, hid the bathroom, then turned away from its mirror. Those frames made zero requests. Back in front of the mirror, changing a lamp or the time of day still triggered a new reflection on the very next frame.

## Looking for a change

Compared with `925758bfd` in Chromium on the Windows laptop. Two bathroom views by day, two by night and two moments at breakfast. Five of the six images matched pixel for pixel. In the downstairs day view the camera and lamp values matched. The mean absolute difference across red, green and blue was 0.157 on a scale of 255. The largest channel difference was 9. The site's normal image comparison reported zero for all six. The [measurements](measurements.json) keep the raw differences too.

Both runs used the same scene clock and a local allowance of six minutes for startup. The original scene needed 125 seconds in one run. A further attempt to measure variation reported a failed load before it drew the first frame. The captures do not establish a frame rate improvement or explain the small daylight difference.

After running the bathroom and breakfast pause cases separately on each revision, compare their Playwright output folders from the repository root with `node artwork/concepts/coastal-home/2026-12-13-reflections/compare.cjs BEFORE AFTER`. The [comparison script](compare.cjs) reads the unscaled canvas captures.
