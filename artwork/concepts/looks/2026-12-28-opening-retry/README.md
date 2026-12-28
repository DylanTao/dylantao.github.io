# The second press of 3D

December 28, 2026 · Little La Jolla

I interrupted the first request for the house controller, allowed the next request through and pressed 3D again. The page still said “3D stopped. Try again.” Chromium had remembered the failure. There was no second request.

![The same retry before and after. The left visit is still in 2D with the retry message. The right visit has opened the study.](return.webp)

[The two visits](requests.csv) used the same clock, viewport and interruption. The first failure returns focus to 3D. Trying again now requests a new address for the controller. The version stays the same and a successful download is reused. There is no automatic loop.

[Controller tests](../../../../test/coastal-lazy-loading.test.mjs) distinguish the interrupted file from an error constructing a scene after the file has arrived. [Browser checks](../../../../test/visual/desk-scene.spec.js) also cover going back to 2D during a slow download. The PC captures and checks stay in the local `2026-12-28-opening-retry` folder.
