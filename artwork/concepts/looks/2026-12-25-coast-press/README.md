# Five drawings of La Jolla

[The little coast](http://localhost:8080/?look=cosmic#la-jolla) and the model beside Connect used to show the same shaded buildings in five of the drawn looks. Here the roof, window, pier, water and palms have separate printing instructions. They share the same two images of the scene as Graphite noir. One gives the light. The other gives the surface, its direction and its distance. Changing the look replaces the last drawing pass. The ordinary photographic view loads neither drawing module.

## Cosmic cel

![Halftone hills, offset ink and a dark swell at the foot of the page](footer-1440-noon-cosmic.png)

The first print gave every hill a field of heavy red dots. The water looked ruled. Lighter dots put the hill behind the roofs, and the broken reflections along the real shore interrupt the ink on the water.

## Silkscreen and Field notes

![Five inks and paper on the small La Jolla](mini-390-noon-silkscreen.png)
![Violet contours and a lamp beside the shore](footer-390-evening-field-guide.png)

Silkscreen takes its five inks and paper from the current page. In the afternoon the first version left a yellow lozenge around the credit. Now a dark wave reaches all the way across the foreground. A building and a pier can still stand in front of it. In Field notes a lavender contour describes the pier and shorter marks follow the water.

## Brushwork

![Brush marks follow the hills, roofs, windows and swell](footer-1440-noon-paint.png)

The glass takes vertical strokes, the water long horizontal ones. On the far relief, projecting the hillside's height keeps the marks from stretching into streaks.

## Thermal print

![A warm window, people around a fire and cooler water](footer-390-evening-thermal.png)

This is a drawing of relative warmth. The model integrates an ideal day of sunlight in quarter-hour steps. Sand, masonry and water have different cooling times. Choosing an earlier hour recomputes their warmth from the same daily cycle. The fire, window and pier lamps warm nearby surfaces by distance. The values are artistic estimates, with no sensor readings or weather calibration.

## Checks

On the Windows PC, Chromium with Direct3D drew the two views at 1440, 1280, 768 and 390 CSS pixels at noon and in the evening. The comparison includes the photographic view and Graphite noir, for 112 captures. The smaller widths emulate the viewport. A physical phone still needs a separate check.

Each timing is the median of eight medians. Each view drew 30 frames at rest with one pixel read back after every draw. The numbers include the wait for the GPU. They say little about the cost of entering the house or compiling a shader for the first time. The contrast column gives the lowest ratio measured in a two-pixel ring around the actual credit glyphs on the home page, including Back to top on a small screen.

| Look          | Miniature, ms | Footer, ms | Minimum contrast |
| ------------- | ------------: | ---------: | ---------------: |
| Photoreal     |             3 |          4 |           4.54:1 |
| Cosmic cel    |             2 |          4 |           7.37:1 |
| Silkscreen    |             2 |          4 |           7.92:1 |
| Field notes   |             2 |          4 |           6.81:1 |
| Brushwork     |             2 |          4 |           7.45:1 |
| Thermal print |           2.5 |          4 |          14.68:1 |
| Graphite noir |             2 |          4 |           8.12:1 |

Use [the comparison](probe.cjs) with Docker on port 8080. From the repository root, run the command below. The abbreviated [measurements](measurements.csv) keep per-view timing, contrast and texture counts. Raw captures are in the dated local archive.

```powershell
node artwork/concepts/looks/2026-12-25-coast-press/probe.cjs .jekyll-cache/visual-qa/print-review realistic,cosmic,silkscreen,field-guide,paint,thermal,pencil noon,evening 1440,1280,768,390 / served 30
```
