# The Style chooser's pixel pictures (December 7, 2026)

Kept for the record. The site no longer loads these files.

On December 7 the Style strip in the time, style and sound panel changed from six GPU stills of the house to a slider with a small picture above it. The first picture was drawn in code: `look-pixels.mjs` drew a coarse pixel picture of the house on the coast, and redrew it for each look in that look's manner (halftone dots, field-note washes, graphite lines, brush marks, a heat print). `look-pixels.test.mjs` is its test; it imported the module from `assets/js/` and is kept beside it as written.

Sirui judged it that evening: the pixel picture did not show what a look really does to the house. It gave way to six real pictures, one per look, each the 3D house rendered by that look itself (`assets/img/media-controls/looks/`, made by `bin/capture_look_pictures.cjs`).

What the pixel picture looked like in the panel, in Graphite noir: [his screenshot of December 7](../../../../docs/images/review-2026-12-07-night/07-graphite-noir-home-top.webp).

Why it is kept: on December 7 he asked that nothing made along the way be thrown out. "Those intermediate artifact for you to both sense make and for me to check progress are actually not bad things."

The module went out of the live site in the commit that added this folder; its history is in `git log --follow -- assets/js/look-pixels.mjs`.

What it drew for each look, at the chooser's width of 88 pixels (and, last, Photoreal across the whole 92-pixel scene), drawn again on December 8 by running the kept module in a browser (`tools/out/design-journal/scripts/render_code_drawings.cjs` on the PC; full-size PNGs in `C:/dev/site-takeover-worktrees/tools/out/design-journal/code-drawings/`). The seventh, Screen print, was drawn for a coming look and never shown in the live chooser.

![The pixel picture in each look](pixel-pictures-seven-looks.webp)

How the pixel house was drawn, version by version, while the chooser was built (`work/panel-chooser-20261207`): the second and fifth versions, each looks top to bottom, and the swap test that checked the picture against the house seen from the sea (the gym under its shelf, the lunette, the study's tall glass). Full-size originals in `C:/dev/site-takeover-worktrees/tools/out/panel-chooser/house/`.

![Pixel house, versions two and five, and the swap test](house-versions.webp)
