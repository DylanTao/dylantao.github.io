# One marker for the study

December 28, 2026 · Little La Jolla

I opened the study at 5.45 pm, opened the drawing slider and sent the canvas a graphics loss event. I came back through the 3D button. Five records had become ten and six gym stations had become twelve. The two location dots sat exactly on top of each other.

![The room sheet after reopening. One dot marks Cave study. The drawing control is folded again.](again.webp)

[The same visit before and after](retry.csv) counts the actual choices, excluding the station prompt. The marker and spoken location leave with the old controller. It also stops watching the action bar for hints. The new controller builds a single list for each room.

The [browser test](../../../../test/visual/desk-scene.spec.js) interrupts a keyboard choice before the short pause ends. It checks focus on the 3D button, then compares the options in order and reopens the drawing control. The other failure tests cover a missing decoder and a missing house. The simulated event checks page recovery in Chromium on this PC. How often a driver loses the context is a separate question.

Full visits, measurements and test logs stay in the local `2026-12-28-room-return` folder.
