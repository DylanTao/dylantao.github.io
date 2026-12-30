# A desk with the lamp still on

A reader asks to look around. One missed download for the glow around the lamp used to put the portrait back. The house, the study and the lamp could all have loaded.

![At the top, the failed opening and a normal study. Below, the study opens with a missing download and with a late one.](opening.webp)

## What the room needs

The scene requests the glow alongside the house. Once the renderer needs the effect, it allows another 1.5 seconds. The normal picture keeps the same strength, radius and threshold (0.28, 0.42 and 1.6). If the request fails or stays pending, the lamp still illuminates the room. A late response leaves the picture alone until the next opening.

At 17:12 in the study, Chromium on Windows made one request in each enabled case. A 503 stopped the opening at `3bcea42599`. On the revised page all four cases reached a drawn frame with the cached light. Holding the module until after the room opened and then delivering it left the effect off. An explicit `bloom=0` made no request. There were no uncaught page errors.

The baked light uses the same 736,735 triangles. The probes, transport, moments and lounge geometry match the earlier cache. The first scene budget now measures 4,189,757 bytes, with 4,547 bytes left. These checks measure recovery and transfer size. They give no phone timing.

## A paper on the desk

Choosing DesignWeaver from the study used to lose the room on browser Back when the page had to be rebuilt. The same entry now remembers the study from the Rooms menu, the link above a focused paper or the second press on the paper. A modified click leaves the current entry alone. Back consumes the return address. Reload still opens on the portrait.

## When the piece ends

A change to the scene could restart a finished recording. A mutation observer passed its own second argument into the place reserved for an explicit Play request. The observer now checks the room without requesting playback. In Chromium, ending the source and switching from 3D to 2D leaves the theme silent. Pressing Play starts the music again. Listening on a phone remains a separate check.

## Repeat

Use the local preview with a fresh output directory. The `before` case expects the older loader. The other four expect the current loader.

```powershell
$env:NODE_PATH = (Resolve-Path node_modules).Path
$env:OUT = Join-Path $env:TEMP "study-opening"
node artwork/concepts/looks/2026-12-29-lamp-glow/check.cjs normal missing stalled off
node --test test/site-sound-silence.test.mjs test/coastal-music.test.mjs
$env:NO_WEBSERVER = "1"
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
npx.cmd playwright test --config test/visual/public.config.js --project=desktop-1440 --workers=1 desk-scene.spec.js --grep "bloom module leaves|the occupied room and avatar|Back from |the study papers are reachable|album focus, playback"
```
