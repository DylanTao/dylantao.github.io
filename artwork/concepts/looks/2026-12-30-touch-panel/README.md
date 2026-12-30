# One tap in the middle

![WebKit before, WebKit after and Chromium after, at a 390 pixel viewport](fit.jpg)

On the CV a 366 px panel contained a 443 px grid in mobile WebKit. The last style was beyond the edge. A tap at x = 195 selected Field notes. The panel now fits the grid to the available width and applies its horizontal correction at the fixed inset. A real touchscreen event at the same position selected Pencil in both engines. On WebKit the denser sheet also keeps page text from competing with the controls when the top layer fails to blur it.

Two more failures needed separate tests. In Chromium and WebKit, moving 37 px down and back before release used to change the style. A following stationary tap could also be ignored for 600 ms. The fallback now follows a single contact, retiring it on a drag, a scroll, cancellation or a handled release. A stationary touch can still finish after the browser cancels its pointer.

A failed preview stayed blank on reopening in WebKit. Assigning the same URL to the same image made no new request. Removing its broken source on failure restored the image with a single request on reopening. The tests abort the first image, check the selected look and reopen twice.

See [the phone tests](../../../../test/visual/site-sound.spec.js). The screenshots use a 390 × 844 CSS pixel viewport and the CV at the local time. Emulation leaves physical device checks open.

## Recheck the fit

With the site running on port 8080, run `node artwork/concepts/looks/2026-12-30-touch-panel/responsive.cjs <scratch-directory>`. Across seven looks, four viewport sizes (320 × 640, 390 × 844, 740 × 355 and 768 × 1024), Chromium and WebKit, all 56 panels fit horizontally. The short landscape panel can scroll vertically. This sweep checks the panel and its control bounds. The centre tap, scroll and retry tests above exercise the controls.
