# One press at the entrance

December 28, 2026 · W1 and W2 · Windows PC

I chose the clifftop entrance, then pressed V while the room was still opening. Nothing happened. In the [previous comparison](../2026-12-28-first-footing/README.md) the test tried to click Walk at the same point, waited for the button to become available, then delivered the click. A person pressing V got no such second chance.

Walk now remembers a single request for the room I chose. I can press again to cancel. If I choose another room, leave full screen, open a modal or the room fails to load, the request ends. The first step still needs the geometry and a valid place to stand. Whole home and following Sirui keep their own controls.

## One place to look

![First trial above left and the revised phone controls above right. The progress line used to sit behind the bottom panel. Below, the Walk button signals loading and the clock returns at the entrance.](bar.webp)

In the first trial, the phone showed the message twice and covered the progress line with the controls. The clock now gives up its line to the cancellation hint. The bar keeps its height.

I caught a second input problem here. When I pressed D to start moving, the page could still take it as a request to drop a record in the study. The movement keys now wait for Walk. They leave the record where it is, and holding a key during loading never starts motion by itself.

## The click and the first step

I compared two pairs of visits on the RTX 3080 Ti at 1920 × 1080. Each time the same visit opened on the lizard at 1 pm. The test chose the entrance, immediately asked to click Walk, then held W for 1.38 seconds. Times below start at the click request and end at three different events, all on the page clock. They include browser automation delays.

| Visit       | Click received | Entrance ready | Walking enabled | Distance |
| ----------- | -------------: | -------------: | --------------: | -------: |
| Before 1    |       6,699 ms |       4,595 ms |        6,702 ms |   2.81 m |
| One press 1 |         462 ms |       4,953 ms |        5,909 ms |   3.02 m |
| One press 2 |         441 ms |       5,265 ms |        5,283 ms |   2.63 m |
| Before 2    |       5,653 ms |       4,593 ms |        5,654 ms |   2.85 m |

In both pairs, the page received the new click within half a second. Walking began 793 and 371 ms sooner from that request, even though the room itself took longer to open. Measured from full screen, one visit was faster and one was slower. The measurements are too small a sample for a general speed claim. Every walk kept all eleven room attachments, the collision worker, the moving reflection and the same avatar.

[Repeat the route](repeat.py) from the repository root on this revision with the preview at port 8080 and `OUT` set to a new folder under `.jekyll-cache/visual-qa/`. The script uses the previous study's browser route and reads the four earlier scene modules from local commit `9c97b8852`. Run one browser at a time.

## A separate trial with the shader queue

In two earlier pairs I raised the limit on outstanding programs from 10 to 14 during the batch of eleven rooms. That removed 586 and 724 ms of waiting between submissions, but the final wait grew from 1,721 and 1,563 ms to 2,250 ms both times. From the request for full screen to walking, the previous order took 6,789 and 6,472 ms. The larger queue took 6,812 and 6,784 ms. I kept the smaller queue.

## Checks

The [browser test](../../../../test/visual/desk-scene.spec.js) holds back the entrance artwork while the visitor starts, cancels and starts again. It checks focus, the two text lines, the progress track, the records and the final standing position. It passed at 1440, 1280, 768 and 390 px. In separate runs I held back the controls instead and changed my mind in favour of the living room. The [control tests](../../../../test/coastal-walk-demand.test.mjs) also cover both arrival orders, a failed request, suspension and disposal.

The local `2026-12-28-one-press` archive keeps the traces, the first attempts and the four-width evidence. Phone sizes here are browser emulations. Frame pacing on the stairs, real phone use and an unexpected graphics reset remain open.
