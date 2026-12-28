# When can I press Walk?

December 28, 2026 · [W2](../../../../docs/todo.md#w2-speed) · local main at `a9cd1e227`

I asked for Walk as soon as I chose the entrance. The button stayed grey while the scene opened. In one keyboard check I pressed V during that stretch. Nothing happened. The entrance finished loading, but it still waited for another press.

I had been timing the whole stretch from asking the browser to click until the test saw the switch change. That made the end of the wait look longer than it was. This time I marked when the button became available, when the click reached the page and when the page actually switched to walking.

![Six walks split into choosing the entrance, waiting for the button, waiting for the test click and entering Walk. Opening the entrance took the largest share each time.](walk.svg)

## What took the time?

The blue interval starts when the test first tries to press Walk. The button was already unavailable. The tan interval is time the test took to deliver the click after the button came back. The last interval includes whatever was still needed for a safe first step. In five visits the switch changed within 35 ms of the click. In the first it took 1,046 ms.

I tried starting the worker that checks the ground when full screen began loading the rooms. I kept the same geometry and waited for the same collision checks. The first collision map took a median of 251 ms from starting the builder, down from 302 ms. The whole trip took longer in two pairs. I kept the current order.

| Median in three visits, ms                   | Current | Early worker |
| -------------------------------------------- | ------: | -----------: |
| Request until Walk became available          |   4,749 |        4,792 |
| Available until the test delivered the click |   1,060 |        1,267 |
| Click until walking                          |       2 |            3 |
| Opening full screen until walking            |   6,901 |        8,245 |
| Extra time before the test saw the new state |     767 |        1,005 |

The medians are independent. The timer stops when the page enables walking. The camera continues to move after that. This small comparison gives no reliable speed gain. Next, time the entrance materials and their program queue up to the moment the button becomes available.

## Repeat the comparison

The [probe](press.cjs) extends the [first walk](../2026-12-28-first-stride/README.md) with a clock inside the page. Use local Chromium, the same GPU and the same revision for each pair. The worker experiment assumes one visit per page. It stays out of the site.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-28-first-footing"
$env:OUT = ".jekyll-cache/visual-qa/footing-repeat"
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
foreach ($name in "button-1","earlybutton-1","earlybutton-2","button-2","button-3","earlybutton-3") {
  node "$study/press.cjs" $name
  if ($LASTEXITCODE) { throw "Walk failed" }
}
python "$study/chart.py"
```

All six visits used the RTX 3080 Ti at 1920 × 1080, the same lizard, eleven arrivals before entry and a moving 640 × 360 reflection. I checked the railing, stairs and landing in each capture. The local `2026-12-28-first-footing` archive keeps the six traces and pictures, the earlier probes and the failed keyboard attempt.
