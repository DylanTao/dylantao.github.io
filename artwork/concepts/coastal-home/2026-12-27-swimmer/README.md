# The view straight down

Look down at the sand and swim towards it. At the steepest angle the old stroke carried you 4.35 m past the spot in three seconds. Now it carries you 74 cm. Those are the commanded distances at steady speed in open water. The seabed still limits descent. Kicking sideways stays level.

## A wave at the eye

![Looking down through one wave, before above and after below](down.webp)

The camera is 9.5 cm above the water, 1 mm above, 3 cm below and 9.5 cm below. It points down 76°. In the top row a strip of sky stays in the frame. The old film always kept part of the horizon in view. The new one tests where each camera ray points. The same shader bridges the last five centimetres, where the near plane clips the surface, with a moving reflection. This is an approximation of the wave. It uses the existing transparent draw.

![Looking up from 9.5 cm below and 1 mm above the water, before and after](up.webp)

Looking up, the disc of open sky leads into sunlight. The old dark strip disappears. In a separate check with just the film at zero depth, the level views at 640 × 400 and 390 × 844 matched their old PNGs byte for byte.

## Back to the same spot

![A paused dive on return to Walk, above water on the left and still swimming on the right](resume.webp)

I went out from the shallows, tapped Dive, let the swimmer settle and took a look around in orbit. On the left I came back 41 cm above the water. On the right I held at 58 cm below it and kept my zoom. Returning mid-ascent kept the Surface button disabled until the swimmer reached air. Choosing the entrance put me back on dry ground with the ordinary lens.

## Repeat the checks

Local main from `5bb325561`, December 27. Chromium on the Windows RTX desktop. The touch run used an emulated 390 × 884 screen with reduced motion. The keyboard regression holds a forward stroke, releases it in orbit, checks for drift and interrupts the ascent. The full coastal comparison uses 24 poses at 13:00. Fish and wave phase can differ. The physical phone check and a visible swimming stroke remain open.

```powershell
$d = "artwork/concepts/coastal-home/2026-12-27-swimmer"
$patch = "artwork/concepts/coastal-home/2026-12-24-dive/positions.json"
node bin/lab_scene.cjs .jekyll-cache/visual-qa/wave --base=http://127.0.0.1:8080/ --w=1280 --h=800 --clock=2026-10-23T13:00:00-07:00 --live --live-paths=assets/js/home-scene "--patch=$patch" "--actions=@$d/views.json"
node "$d/wave.cjs" before
node "$d/wave.cjs" current
node --test test/pacific-diving.test.mjs
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
$env:NO_WEBSERVER = "1"
npx.cmd playwright test --config test/visual/public.config.js desk-scene.spec.js --project=desktop-1440 --grep="Walk mode walks on the keyboard" --workers=1
```

The touch replay, rejected flat film, full frames and logs stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-swimmer/`.
