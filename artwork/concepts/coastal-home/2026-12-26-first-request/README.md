# The first request for the house

December 26, 2026 · Y13, W2 and A7 · Windows PC

The first visit opens on the portrait. A sustained approach to the 3D button on a suitable connection can fetch the small room index at idle. A direct click used to wait for the renderer to load before asking for that same index. Now the page starts both together and passes the result to the renderer once. The first view of the study stayed the same.

![The same study after a cold opening, with the reader at the desk and the bookcase behind](study.png)

## Timing a direct click

[Four pairs of visits](numbers.json) in fresh Chromium processes followed two practice visits. The loopback server used gzip, a 10 Mbps limit and 45 ms latency. The clock, arrival character, reduced motion setting, 1440 × 900 viewport and RTX 3080 Ti were the same. The scripts for both variants came from source, the rest from the preview. The client had a fresh HTTP cache each time. Times run from the actual click event to the ready attribute.

| Pair | Previous wait | With the index in parallel | Earlier by | Shell request started earlier by |
| ---- | ------------: | -------------------------: | ---------: | -------------------------------: |
| 1    |     20,081 ms |                  19,944 ms |     137 ms |                           177 ms |
| 2    |     19,280 ms |                  19,170 ms |     110 ms |                            83 ms |
| 3    |     19,532 ms |                  19,259 ms |     273 ms |                            −3 ms |
| 4    |     19,232 ms |                  19,129 ms |     103 ms |                             4 ms |

The median paired saving was 124 ms. In the old version the request started over two seconds after the click. In the new version it started within 1 ms. Sharing bandwidth with the modules cost time. The controller reached the home stage 84 ms later at the median of the paired differences. One shell request started slightly later. The small sample supports removing a serial wait. Most of the 19-second opening still lies elsewhere.

Each visit transferred one index and one house shell and restored the light cache. The eight study canvases matched byte for byte. A separate pair with a sustained hover was essentially a tie at 19,217 and 19,215 ms. The earlier page read the cached index again. The new one passed on the parsed result.

Ten more pairs stopped at the portrait. None requested the renderer, scene index or models. Median first contentful paint was 562 ms before and 560 ms after. Page load medians were 1,961 and 1,991 ms. The direction varied across visits. The homepage script added 191 compressed bytes. The [earlier link comparison](../../looks/2026-12-26-controls/README.md#waiting-for-the-house) covers Publications.

## Leaving during loading

Before module delivery, returning to 2D cancels the request. A rapid return to 3D can share the pending module import and asks for a fresh index. An invalid JSON response gets one ordinary retry. The tests cover both request orders.

A separate delayed response exposed a second path. After the controller had mounted, returning to the portrait while the index was still on the wire let **13 model downloads** start in the background. The controller now holds the completed index at that boundary. In the same check, zero models started behind the portrait and all 13 started on re-entry. The full browser check follows the return through to the furnished room. This guard was added after the four timing pairs.

Starting the pen drawing during the module download was also tried. At one second the only new mark was a thin orange circle in the empty panel. The house lines depend on work that had yet to finish. Keep the existing drawing sequence for now.

## Which clock and which cache

The original startup command measured across browser automation calls and a polling interval. Its analytics route also disabled the HTTP cache. In a [small controlled page](clock.cjs) the page took 89 ms and the command reported 355 ms. The two sessions fetched the same three files six times. With the corrected command the page took 92.6 ms, its reported click time was 93 ms and the server saw three transfers. Deliberately enabling a route restored the six requests.

The Chromium command now blocks analytics through the browser's network controls and reports the automation and page clocks separately. WebKit, module overrides and avatar interception still use routing. Check transfer sizes before claiming reuse.

A separate unthrottled repeat on the local proxy opened the actual study in 16,123 ms and then 8,640 ms. The second session transferred zero bytes for the controller, index and house shell. This combines browser and driver effects. It cannot isolate the contribution of any one file.

## Repeating the comparisons

Use the Docker preview on port 8080. The [comparison](replay.cjs) uses a separate loopback server at port 4163 and the old loader from `37ef5c318`. The proxy pins the character so the browser can keep its normal HTTP cache. The command's own avatar option would disable it.

```powershell
$dir = "artwork/concepts/coastal-home/2026-12-26-first-request"
node "$dir/clock.cjs" old current override
node "$dir/replay.cjs" base-warm ahead-warm base-1 ahead-1 ahead-2 base-2 ahead-3 base-3 base-4 ahead-4 hover-base hover-ahead
node "$dir/replay.cjs" warm
```

Names beginning with `paint-` stop at the portrait. The ten pairs used `paint-base-0` and `paint-ahead-0` through 9, reversing order on odd pairs. The visits, diagnostics and pen trials are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-first-request/` on Windows.
