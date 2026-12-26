# On the other side of the glass

The paw arrives while the reader is still. Duh startles, looks towards it and taps twice. The toes flatten against the glass and their print lingers for a moment as the cat lets go.

![Duh sees the paw](startle.png)
![The first tap](tap.png)
![The second tap by day](day.png)

In the first drawing, the outline closed around the wrist like a badge. Duh's other arm crossed his face. We let the fur fade towards the wrist and put the far arm behind him.

![The earlier silhouette](first.png)
![The still print](still.png)

A quiet page gets one chance to find a clear side, after at least eight seconds. The first day gets none. From the second day, the chance rises five percentage points per visiting day up to one in four. Only the last day, a count capped at six and whether the visit is still due stay in this browser. A reader can turn the page without losing the chance if the last margin was too small.

The moving sequence lasts 2.94 seconds. Reduced motion gets the still print alone. Scrolling during the second tap cleared the drawing and left Duh at rest. On the 390 px home page Duh was peeking from the bottom, so the paw stayed away. The ordinary automated visit showed no paw.

[Repeat the local comparison](visit.cjs) with Docker serving this checkout on port 8080. From the repository root, run `node artwork/concepts/looks/2026-12-25-other-side/visit.cjs`. The comparison loads a local copy of the three modules into separate test pages with a return visit already due. It substitutes that reader only inside the test pages. The automation control retains the normal gate. See [the storage and pose checks](../../../../test/duh-glass.test.mjs) for the ordinary draw.
