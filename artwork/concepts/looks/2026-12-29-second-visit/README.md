# Coming back to the room

A visitor opens DesignWeaver from the library and presses Back. On a phone the library used to return in a small frame. A second Back appeared to do nothing.

In browsers without native full screen, entering the room adds one history entry. On a fresh page after Back, the room came back but the full-screen view attached to that entry did not. I reused the entry only after the room opened. The next Back closes the view once. Reload still opens the flat desk. Returning to an embedded room keeps it embedded.

## Two bars

The return worked at 390 pixels wide, but the room controls had wrapped over the ladder hint. A single fixed margin had assumed a single row. The scene now measures both bars. While walking, a hint sits below the actions. In a room it sits above the controls.

| Before                                                  | After                                           |
| ------------------------------------------------------- | ----------------------------------------------- |
| ![The two lines of controls hide the hint.](before.png) | ![The hint sits above the controls.](after.png) |

## When the recording arrives during silence

A music request can finish decoding while the phone has interrupted the audio graph. Chromium reproduced the same timing with a suspended AudioContext and a real MP3. The graph resumed with the track in memory, still silent. Now it checks the visitor’s current choice when running resumes. The track started once. Suspending again did not duplicate it, and switching Music off kept it silent on return. I have yet to hear a phone interruption and the seven recorded transitions through the device speaker.

## A drawing that never arrives

A failed request already had a retry. An import that never settled could hold the first view indefinitely. The house now allows twelve seconds for the drawing module. If the request stalls, the opening uses Photoreal and keeps the saved choice. If the visitor already has a view, that view stays. The loader can discard a late module without drawing it. In Chromium I let the old Pencil download finish while its replacement was still loading. Photoreal stayed visible until the second request completed. The style switch then changed the room and page together.

## Finding a paper

A reader could jump to a study plot by name, yet searching for Physion++ found nothing. The palette now reads titles from the public bibliography for papers with no project entry. It links the workshop and the roadmap separately. On a fresh navigation the header can appear before the palette is listening. Its search button becomes available as soon as it can accept a click, even while the dialog code is still loading.

## Checks

The [room journeys](../../../../test/visual/desk-scene.spec.js) cover a paper and a craft, browser Back, reload, a stalled drawing and a late response. The [fullscreen tests](../../../../test/coastal-fullscreen.test.mjs) cover both fallback layouts, history and the two bar heights. [Sound](../../../../test/site-sound-silence.test.mjs) uses Chromium's Web Audio graph. The [reading checks](../../../../test/visual/reading-effects.spec.js) type titles and remembered fragments, follow the result with Enter and keep the study shortcuts. Mobile checks use Chromium touch emulation. Physical gestures, phone audio and other graphics drivers still need a device.
