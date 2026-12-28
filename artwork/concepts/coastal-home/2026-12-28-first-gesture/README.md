# The first drag belongs to the visitor

December 28, 2026 · Pencil, local PC

Drag 120 px to the right and 40 px up as soon as the reading room opens. The static room drawing still had 97% opacity over a rotated study. It doubled the shelves and chairs. The drawing now leaves on the first gesture. At rest the ordinary 1.5 s hold and 1.7 s graphite dissolve remain, with a shorter transition on the moving breakfast shot.

| Before                                             | Same gesture after                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| ![Two sets of bookshelves and chairs](before.webp) | ![One set of bookshelves and a clear view of the desk](after.webp) |

The first drag left one fully opaque WebGL canvas. [The loading tests](../../../../test/visual/loading-drawing.spec.js) also held a model back and turned on reduced motion during loading, once with the worker and once with the phone layout and page fallback. Both had one visible live canvas and no remaining drawing on the first ready frame. The unchanged light and dark reveals, motionless fallback, orbit and zoom passed. The cache was regenerated against the controller sources.

The desktop test uses Chromium on Windows. Physical phone timing remains open. The local `2026-12-28-first-gesture` folder keeps the replay, captures and reports.
