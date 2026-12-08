# The Style strip's six GPU stills (December 6, 2026)

Kept for the record. The site no longer loads these files.

On December 6 Sirui said of the drawn Style strip: "the artist render of style is not great". The answer that night was to stop drawing the looks and show the house itself. `capture_style_strip.cjs` opened the scene lab on this PC's GPU and took one supersampled still of the house from the sea at one fixed minute of a weekday, with reduced motion, in each of the six looks. `media-miniatures.mjs` held each still's average colour, shown while the picture loaded. The chooser cropped each still to the house with CSS.

| Photoreal                    | Cosmic                 | Field guide                      |
| ---------------------------- | ---------------------- | -------------------------------- |
| ![Photoreal](realistic.webp) | ![Cosmic](cosmic.webp) | ![Field guide](field-guide.webp) |
| **Pencil**                   | **Paint**              | **Thermal**                      |
| ![Pencil](pencil.webp)       | ![Paint](paint.webp)   | ![Thermal](thermal.webp)         |

What was learned: the stills were honest (each is what the look does to the house), but they sat in a two-by-three grid. On December 7 Sirui wrote that "a 2\*3 grid might not be the best design" and asked for a slider, "maybe slider but mayber designed", with "a pixel art re=psetnation of rendering style" (`6038dbd1c`). A reading on December 8, not his: at strip size the Pencil and Field guide stills are pale against the panel's glass, and the cliff fills more of the frame than the house. The strip became a slider with a pixel picture drawn in code ([the next folder](../2026-12-07-style-chooser-pixels/README.md)), and on December 8 six new renders made by each look itself, framed on the house (`assets/img/media-controls/looks/`, `bin/capture_look_pictures.cjs`).

Made in `ef1b9f95d` (December 6). Removed from `assets/img/media-controls/looks/`, `assets/js/media-miniatures.mjs` and `bin/capture_style_strip.cjs` in `592fad424` (December 7), "so nothing in the site, the tests or bin/ uses" them. Restored here from `592fad424^` on December 8 at Sirui's request that nothing made along the way be thrown out. The stills are the originals, byte for byte (1224 x 408).
