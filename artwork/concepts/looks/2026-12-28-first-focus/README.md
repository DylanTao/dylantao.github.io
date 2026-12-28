# The first keyboard stop

December 28, 2026 · F42

I opened Build rhythm and triggered a change of viewport before Duh found a seat. During the wait, the Pet duh button could take focus while Duh was completely transparent. A visitor pressing Tab could lose track of the cursor.

The first seat now waits for the viewport to settle. Until then the button stays hidden and outside the tab order. Duh can still come in with a short roll or appear in place under reduced motion.

## Before the first seat

These counts are animation frames in which the hidden companion accepted focus in a single Chromium visit at 1440 by 830. Frame counts depend on the machine.

| Viewport change | Motion  | Before | After |
| --------------- | ------- | -----: | ----: |
| Resize          | On      |      9 |     0 |
| Scroll          | On      |      9 |     0 |
| Resize          | Reduced |     10 |     0 |
| Scroll          | Reduced |     12 |     0 |

All four visits finished with Duh visible, at full opacity and in the tab order. A separate regression check exercises resize and scroll at both 1440 and 390 pixels. The open question is still how the entrance feels on a slow phone under load.
