# The missing preview

December 28, 2026 · [The seven looks](../../../../docs/look-worlds.md)

Sirui asked for the style to reach across the page, sound and 3D scene. A visitor choosing a look can see a small picture of the house before entering it. If the first image failed to load, the controls still worked but the window stayed empty on every subsequent visit to the panel.

![Two openings of Style on a narrow screen. The second shows the Thermal preview.](return.webp)

I kept the chosen style and cleared just the failed picture's ID. Only the most recent selection can do this. Closing and reopening asks for the missing picture once. A successful image stays in place on the next visit.

For each of the seven choices I interrupted the first WebP request, then opened the panel twice more. At 390 pixels in light mode and 1440 in dark mode the cumulative requests went from 7, 7, 7 with the blank window to 7, 8, 8 with the right picture. [The browser test](../../../../test/visual/site-sound.spec.js) repeats the Thermal case. I repeated the check after changing the hour.

## One light for seven drawings

![Seven horizontal rows of the same house. Four columns move from early afternoon to dusk.](light.webp)

Left to right, 1:30, 4:15, 5:30 and 5:55 pm on October 23. I kept the camera, crop and date fixed and drew each frame from the [current scene](../../../../bin/capture_look_pictures.cjs). In Thermal, the first two columns lose the windows in the shade. The last brings them out but darkens the room and lawn together in Field notes. I chose 5:30 for all seven. At the slider’s size, the low sun still leaves a strip of blue across the pool in Brushwork.

The [seven WebPs](../../../../assets/img/media-controls/looks/) total 173,870 bytes, down from 174,244. Each is 736 × 216 pixels. The original set, four sets of full frames, crops and measurements stay on this PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-palm-wake`.

## The missing typeface

![Field notes at the top of the blog. The fallback above gives way to Newsreader below after a failed download.](newsreader.webp)

I interrupted the Latin font request. Clearing the JavaScript promise still left Chromium with a failed font face. After a switch away and back, the heading was still in the fallback. Recreating the failed rule in the same stylesheet lets the browser fetch the same URL again and keeps the other subset in place.

Chromium and WebKit recovered when the first request failed. Both kept keyboard focus on Style. At 390 and 1440 pixels I held the request offline until I switched away. Choosing Field notes again fetched one replacement and loaded the face. A physical Mac and phone are still separate checks.
