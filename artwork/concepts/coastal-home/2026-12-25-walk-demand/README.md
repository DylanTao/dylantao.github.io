# The first room can wait to load Walk

The desk opens in orbit. Walk becomes available in full screen. The embedded room now loads just the camera constants, entry listeners and gamepad edge detector. Opening full screen starts the collision field, jumping, touch sticks and floor paths. A first tap while the download is pending starts walking when the controls arrive. A second press cancels it.

![The study before entering full screen](study.png)

## Transfer and timing

The [request records and screenshots’ hashes](results.json) cover a cold Chromium visit to the default look at each size. The same four scene requests disappeared in every case. Five modules waited for full screen and one entry module took their place. Neither version requested them in 2D.

| Viewport    | Scene requests before → after | 3D click to ready, ms before → after | First canvas PNG |
| ----------- | ----------------------------- | ------------------------------------ | ---------------- |
| 1440 × 1000 | 164 → 160                     | 21,835 → 26,330                      | Identical        |
| 1280 × 800  | 164 → 160                     | 25,778 → 28,010                      | Identical        |
| 768 × 1024  | 164 → 160                     | 23,999 → 22,081                      | Identical        |
| 390 × 1000  | 164 → 160                     | 23,528 → 23,357                      | Identical        |

The affected modules, including the scene controller, fell from 73,212 to 54,495 bytes on entry. That saves **18,717 bytes** at gzip level 8, estimated from the production compiler output. A visitor who enters full screen ultimately loads 1,310 more bytes across those modules. The collision worker still loads its own copy of the collider. Timing varied in both directions across single local samples. These runs establish a smaller initial download and leave any speed improvement unproven.

The first-scene budget separately uses gzip level 6 and a conservative list of 156 modules. Recompiling that list gave 844,781 source bytes and 539,682 compiled bytes. The updated allowance credits 305,000 of the 305,099 saved bytes. The scene controller import changed the signature of the indirect light cache. Rebuilding it kept the probes, transport, moments, configuration and lounge geometry identical. The signature and bake statistics changed.

## Input checks

Desktop drag and keyboard zoom changed 64.65% and 39.82% of canvas pixels in both versions, counting a change above 36 summed RGB levels. With the controls response held, V queued Walk, V canceled, and clicking Walk started it once. Selecting the bedroom before full screen preserved the standing location. W moved forward, V returned to orbit, Walk resumed and Back closed full screen. A separate 390px touch run tapped Walk during loading, then used both sticks together to travel 1.40 m and turn 0.37 radians.

![Touch controls on the patio after the delayed first tap](touch.png)

## Repeat

From the site root with a local preview on port 8080, run the following in PowerShell. The fixture intercepts only the compared modules and the pinned arrival character on the local site. It blocks external requests. Each run starts fresh Chromium at device scale 1 with reduced motion and a fixed December 24 afternoon in La Jolla. The Windows run used an RTX 3080 Ti through ANGLE D3D11. Touch is Chromium emulation. The gamepad edge has a separate simulated test. The first desktop baseline checked exit before full screen had closed. The recorded repeat waits for the Walk button to disappear.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-walk-demand"
foreach ($variant in "before", "after") {
  bundle exec ruby "$job/compile.rb" $variant
  foreach ($case in "desktop", "laptop", "tablet", "touch") {
    node "$job/probe.cjs" $variant $case
  }
}
node "$job/probe.cjs" after delayed
node "$job/probe.cjs" after room
node --test test/coastal-walk-demand.test.mjs
```

The baseline uses commit `24d716c23`. Reports under `.jekyll-cache/visual-qa/walk/` count resources under `/assets/js/home-scene/` started between the 3D click and the first ready state. Only the affected modules contribute to the compressed size above. Each captured arrival PNG is compared by SHA-256.
