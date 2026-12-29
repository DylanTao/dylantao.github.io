# From the patio to the pier

December 28, 2026 · PC · [B1](../../../../docs/todo.md#the-big-picture-december-7-night)

I wanted a way to get from the view of the water to a little world I could turn in my hand. On the patio I can open **Rooms** and follow **A little La Jolla**. The gym leads to the years of work in **Build Rhythm**. In the library I can open the **Paper Constellation**. Each link belongs to one room. At the desk the two papers are still there.

![Three phone-width room menus showing the library, the gym and the patio](room-links.webp)

I followed all three links in the running house on the PC. The library landed on the map itself. In the small view each link had at least 44 pixels of height, and there was still room to scroll through the destinations. I checked focus with Tab and closed the menu with Escape.

## A closer look at the library

![Geisel Library before and after selecting only the visible building for the camera frame](library.webp)

The old frame included the foundations. From above it was easy to lose track of which building I had chosen. Now the camera measures the silhouette above ground, turns with it and keeps the current orbit when I visit another building. The first attempt eased both the turn and the frame. The second motion let the glass bays slip past the edge on a quick drag. I kept that easing for travel between buildings only.

![Evening views of the Design and Innovation Building, Salk Institute and Scripps Pier](places.webp)

Tap a roof or the pier. The model picks the first visible surface under the pointer. Drag away and back to the same point and it stays a turn. Choose the open place again to pull back, or use Home to return to the original view. The list and the sources also work with a keyboard and without the model.

## Checks

- At 1440, 1280, 768 and 390 pixels I visited all four places from their names and from the model. The phone view uses touch emulation on a desktop GPU.
- I turned quickly in both directions with the Design and Innovation Building selected. Across 114 desktop and 110 phone-width animation frames the center of the frame stayed within 0.04 CSS pixels of the viewer center. The nearest corner had at least 54 pixels of clearance.
- With the picking module unavailable, the model still turned. With the model unavailable, the four notes and links remained. Only the large model requests the extra module.

The captures, checks and first versions are kept in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-room-crafts/`. The [live guide](../../../../_includes/la-jolla-place-guide.liquid) and [camera](../../../../assets/js/footer-coast/place-guide.mjs) sit beside the original [model builder](../../../../bin/build_la_jolla_miniature.py).
