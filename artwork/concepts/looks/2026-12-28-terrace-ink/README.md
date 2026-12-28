# Steps in the pool

December 28, Windows. The old painting lost both stool tops at the far end of the pool. A sliver of stone showed through the submerged bench. The same camera in Field notes showed all the steps.

## Under the eaves

The upper picture in each pair is the earlier painting. Below it, light through the water breaks up the long rectangles. A small part of the drawing returns on the shallow steps. The line grows fainter with depth.

![Afternoon. The bench and steps disappear in the older turquoise bands and are legible through the new surface below](day.webp)

![Evening. The stools regain their tops and the deeper risers fade into the blue](night.webp)

## What the brush sees

A stroke on the far wall can start outside the pool and still be seen through water. I checked where the line from the eye to the stroke crosses the water plane. The wash now covers those strokes. A second experiment that tested individual pixels as well made little difference at the rim. I kept the test at the stroke. The bath takes a smaller mark and less of the transmitted colour.

[Six WebGL samples](../../../../test/coastal-transport-rendering.test.mjs) exercise the same shader function in Chromium and WebKit. The submerged floor and the far wall yield to the wash. A sightline beside the pool, a rail above it, an eye below it and a scene without the pool all keep their paint.

## The terrace

![The rail, sheltered planting and roof edge against the distant cliff in Field notes](field.webp)

I checked the near rail and planting against the cliff at a fixed camera in Field notes. Some fine paving joints break into dots at an angle. The terrace geometry and Field notes drawing are unchanged.

![The view from the paving, under the eaves, above the seats, along the rail and into the bath by day and at night](views.webp)

I compared the original shader from `89013a5df` with the served build at 1280 × 800, at 13:30 and 20:10 on October 23 in San Diego. Five views per hour on each version. All 20 captures reported Brushwork and no page errors. The water uses colour and depth already on hand. No extra scene draw or texture fetch. Frame time on a phone still needs a separate check.
