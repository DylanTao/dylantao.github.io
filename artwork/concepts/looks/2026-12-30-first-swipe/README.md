# A swipe before the mug loads

December 30, Windows Chromium. The first frame can arrive after the finger has left. A 34 px swipe across the drawing then tipped the entire cup. Holding the module request open made that failure repeatable.

| First swipe, released before drawing | Cup left on the desk      | Volume remaining | Volume on desk |
| ------------------------------------ | ------------------------- | ---------------: | -------------: |
| Desktop before                       | No, showing the underside |             0.00 |           0.90 |
| Desktop after                        | Yes                       |             0.90 |           0.00 |
| Emulated touch after, 390 px         | Yes                       |             0.90 |           0.00 |

Measure from the press. A move beyond 6 px or a hold of 190 ms claims the gesture. If the drawing arrives during the hold, take the latest offset once. A finger that already left gets no second turn. Escape still puts down a held cup and can close a player with only a tap waiting.

Run `node --test test/home-desk-mug-input.test.mjs` for 24 input checks. In `test/visual/desk-scene.spec.js`, run the cases matching `first swipe|delayed first lift|interrupted pickup` on desktop-1440 and mobile-390. The suite passed five cases. The interruption case is desktop only. The mobile test uses Chromium touch emulation and leaves the phone drawing budget open.
