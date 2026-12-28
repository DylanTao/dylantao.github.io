# Waiting for a temperature

December 28, 2026 · Thermal, reduced motion, Chromium on the Windows PC

The first picture could be a single colour. In the study, the scene marked itself ready on frame three. I held the thermal field, then released it. Nearly four seconds after delivery the scene was still on frame three, with no field. A visitor who wanted less motion had to move something to get the room back.

![What stayed on screen before the change](blank.webp)

## A slow first visit

The field now counts as part of Thermal. The ordinary opening still skips it. In a direct visit to Thermal I interrupted the first request and held the second. The live loading layer kept the pen drawing of the study in place. Releasing the request was enough to reveal the room.

![The room while the instrument loads](sketch.webp)

![The desk and its sources of heat after the retry](ready.webp)

## A failed visit

With both requests blocked, the first view uses the ordinary room. The page and the two style controls should agree with what is visible. The saved choice survives. On a later style change, the old room stays until a full picture is available. Selecting Thermal again after a failed change gives it a fresh request. No frame loop is allowed to keep retrying.

![The room when the first request and its retry fail](fallback.webp)

The browser checks cover the direct link, an interrupted slider selection, cancellation of a pencil drawing and the cooling seat. The same pass checks that a gamepad waking the room carries a brief button press into the next frame, while the frame reads the current sticks and connection. Other computers and physical controllers still need a visit.

The full captures, network failures, before and after frame counts, tests and scripts are in the local study `2026-12-28-thermal-arrival`.
