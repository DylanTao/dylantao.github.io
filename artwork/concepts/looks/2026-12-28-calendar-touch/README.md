# Pressing a year

December 28, 2026 · Build rhythm · L1

Sirui wrote “space feel abit cramped” about the year list. I came back to the [grid](../2026-12-28-year-picker/README.md) on a narrow screen to see what happens as a finger comes down.

![A tap on All years in Chromium. Left, the rectangular blue flash. Right, a quiet edge around the rounded button.](press.webp)

I could see blue corners outside the button for a fraction of a second. The year, the choices inside the grid and the three chart switches now draw their press inside their own edges. The outline uses the colour of the lettering and takes up no extra space.

![In both light and dark WebKit the selected year remains 2023. The right column also shows where the keyboard has moved, to 2022.](arrows.webp)

## Moving a year to the right

I chose 2023 with a pointer, reopened the grid with a tap and pressed the right arrow. WebKit moved focus to 2022. Only 2023 had a mark. Enter would have chosen a different year from the one I could see.

The selected year keeps its fill. Another year that receives focus gets an outside ring even if the browser still thinks the last input was a tap. Escape leaves 2023 in place. The iPhone WebKit regression failed on the missing line before the change and passed afterwards. I also checked the grid with arrow keys in all seven looks in Chromium and WebKit. These were emulated screens.

Local branch `main`. Full frames and the scripts for the touch and keyboard sequences are under `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-calendar-touch/`.
