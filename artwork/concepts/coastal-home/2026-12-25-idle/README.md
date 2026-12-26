# What can be ready before a click?

December 25, 2026 · Y13 · [Where the opening spends its time](../../../../docs/performance-notes.md#the-3d-homes-opening)

## Publications

The home page points to the publications list in several places. An idle browser that supports speculation rules can fetch that document when someone shows interest in one of those links. The rule names only that local URL. It requests a document, never a prerender. The page still opens via an ordinary link.

Across six pairs, all six candidates reported `navigational-prefetch`. Each fetched the HTML only once, about 40 KB compressed. All six corresponding clicks reached the new page's load event sooner. The median was **567 ms** with the rule and **669 ms** without it. A reader who hovers and moves on may spend that transfer without using it.

The home page's own first paint was mixed. Its median was 802 ms with the change and 826 ms without. Median first contentful paint moved from 828 ms to 846 ms. The load event moved from 1,995 ms to 2,080 ms. The hint waits until after load and an idle turn. The script that arranges it still goes over the wire with the home page. Shared-machine variation and six pairs leave the first-screen effect unresolved.

## The house

Keep the manifest hint for deliberate visits. After the page loads and the browser gets an idle turn, a mouse hover or visible keyboard focus on 3D must last 200 ms. A second idle check requests the versioned list of assets at low priority. Nobody has to wait for the hint to use the switch. The application reads the list normally on opening. A quick pass, a touch and a direct 3D visit leave the original loading path intact. No scene module, model or shader is requested by the hint.

On an RTX 3080 Ti in Chromium through ANGLE/D3D11, each of the four prepared openings transferred the list once before the press and read it from the HTTP cache on demand. It was 77,029 bytes compressed. Its request took **132 ms median after a normal press and 1 ms from cache**. The first shell request moved from a median of 2,386 ms after the press to 2,233 ms. In a separate check the cache held another version containing a dummy response. The new version loaded once, then returned the actual house with zero transfer on the next read.

| Pair | Manifest request after press, control / hint (ms) | Shell starts, control / hint (ms) | Press to ready, control / hint (ms) |
| ---- | ------------------------------------------------: | --------------------------------: | ----------------------------------: |
| 1    |                                           131 / 1 |                     2,377 / 2,227 |                     26,768 / 26,052 |
| 2    |                                           124 / 1 |                     2,288 / 2,293 |                     25,113 / 26,018 |
| 3    |                                           135 / 1 |                     2,555 / 2,220 |                     27,002 / 26,319 |
| 4    |                                           133 / 2 |                     2,394 / 2,238 |                     26,293 / 24,903 |

Three of four pairs reached the ready state sooner. Median press to ready moved from 26.53 s to 26.04 s. Shaders and the rest of the scene dominated that wait. The cache hit is consistent across these visits. The entire difference in opening time cannot be attributed to the hint. Median first contentful paint of the home page in this group moved from 1,130 ms to 1,152 ms.

Both hints require a visible online page and a reported 4G connection of at least 5 Mbit/s with Save-Data off. An explicit metering flag disables them. If the browser reports the network type, it must be Wi-Fi or Ethernet. Some browsers report speed without connection type or metering, as this desktop did. In that case the intent check still applies. Missing connection or idle APIs leave ordinary navigation and loading alone.

Four additional pairs left the pointer alone for a second after load and fonts. None requested the house manifest, models, controller or publications document. The homepage script grows by 976 bytes at gzip level six. In these software-only visits the median first paint moved from 762 ms to 682 ms, first contentful paint from 786 ms to 834 ms and load from 2,076 ms to 2,049 ms. First contentful paint needs a larger matched sample on other devices before declaring it unchanged.

## Repeating the check

The [probe](probe.cjs) compares local `home.js` to commit `703933734`. A loopback server fronts Docker on port 8080, holding responses across visits and serving gzip level six with a 600-second public freshness lifetime. Every visit opens a fresh Chromium process. This avoids Playwright request interception, which disables the HTTP cache the experiment needs. The server records the actual requests for the manifest and the publications document. No hosted response headers were measured.

Chromium emulates a 10 Mbit/s connection with 45 ms latency. The page gets a second after hovering over the link or switch. The link visits use no hardware acceleration. The first four pairs preceded a guard to withdraw the rule when the network slows. The last two pairs include it. Like [the startup probe](../../../../bin/measure_coastal_startup.cjs), the scene check waits for page load and fonts, measures the press through `data-scene-state="ready"`, and records the controller's first frame separately. The daylight study is pinned to the Lizard at 13:00 Pacific on October 23 with a 1440 × 900 viewport. Browser automation, the temporary server, native shader caches and the desktop GPU limit comparisons to these visits.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-idle"
$env:VISUAL_PORT = "4149"
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
node "$job/probe.cjs" link-base1 link-new1 link-new2 link-base2 link-new3 link-base3 link-base4 link-new4
node "$job/probe.cjs" link-base5 link-new5 link-new6 link-base6
node "$job/probe.cjs" paint-stale
node "$job/probe.cjs" paint-idle-base1 paint-idle-new1 paint-idle-new2 paint-idle-base2 paint-idle-new3 paint-idle-base3 paint-idle-base4 paint-idle-new4
node "$job/probe.cjs" open-base1 open-new1 open-new2 open-base2
node "$job/probe.cjs" open-new3 open-base3 open-base4 open-new4
python "$job/summary.py"
```

[Paired observations](results.json) come from the per-visit files in `.jekyll-cache/visual-qa/idle/`. Keep the first frame, the cache hit, and the visitor's wait separate when interpreting them.
