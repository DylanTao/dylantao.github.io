# The listening room drawn in code for the Style and Volume strips (November 21, 2026)

Kept for the record. The site no longer loads these files.

On November 21 the two ribbons of the time, style and sound control (Style and Volume) stopped using the generated coastal panoramas and were drawn in code on a canvas. `listening-room-illustration.mjs` drew a cut through the cliff house on a 400 x 88 mm sheet: the alcove with its two wooden horns and record shelf, a low sofa, a lamp, a plant, the hanging hearth, and a window that holds that medium's own drawing of the shore. `media-miniatures.mjs` painted the five shores (cosmic, field notes, pencil, paint, thermal), cross-faded between them as the slider moved, and drew a record console for the Volume ribbon.

![The five Style plates and the five Volume plates, as the restored modules draw them](strips-five-looks.webp)

The picture above was drawn on December 8 by running the restored modules in a browser (`tools/out/design-journal/scripts/render_code_drawings.cjs` on the PC); the full-size PNGs are in `C:/dev/site-takeover-worktrees/tools/out/design-journal/code-drawings/`.

A reading on December 8 (the commits give no reason for the change): one room carried all five looks well enough that the eye could follow the slider, but only the window's shore changed in medium; the horns, sofa and hearth kept the same flat shapes in every look and only changed colour. Later the same day (`8eca0b637`) the controls became vector coastal art (`assets/js/coastal-control-art.mjs`); on December 6 the strip turned to stills of the real house ([GPU stills](../2026-12-06-style-strip-gpu-stills/README.md)).

Made in `dad339044` (November 21). Removed from `assets/js/` in `8eca0b637` ("open in photoreal with a quiet player and vector coastal controls"), the same day. Restored from `8eca0b637^` with a line at the top of each file saying so.
