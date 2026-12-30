# The same 3,249 stars

The first view of the house includes the night sky even at noon. Each star used to carry three coordinates and its own brightness. A direction has unit length, so I can recover the largest coordinate from the other two. One small tag keeps the missing axis, its sign and the original rounding. Since the stars already run from bright to faint, 256 counts can record where the brightness changes.

The [packer](../../../../bin/pack_star_catalogue.mjs) brings 25,992 bytes of binary data down to 19,750. Together, the catalogue and its decoder take 7,132 fewer bytes with level-six gzip and LF endings. The [reference test](../../../../test/stars.test.mjs) checks every decoded position, colour and magnitude in the original order. It also checks a catalogue that ends partway through a brightness group.

## What the browser did

I compared the old and new decoder in the same empty page, alternating which one ran first. Each browser made 1,536 decodes including warmup. Both returned identical floating point values. I checked the hashes outside the timed batches.

| Browser on Windows | Earlier median per decode | New median |
| ------------------ | ------------------------: | ---------: |
| Chromium 145       |                  1.689 ms |   0.178 ms |
| WebKit 26          |                  0.500 ms |   0.125 ms |

These [measurements](sky-browser.json) cover a warm decoder. They exclude fetching, scene setup and drawing the sky. Both browsers used the native base64 reader.

The whole first scene also includes this round of work on mirrors and the coast. The largest of five figures went from [4,190,974 bytes](before.csv) to [4,184,518](budget.csv), leaving 9,786 bytes under four MiB using the existing allowance for compiled modules. Even the [earlier sleeve player](../2026-12-29-sleeve-playback/README.md) would now fit with each figure. Its effect on the typing pose is still hard to see, so I left it out.

## Repeat

From the site root, [the browser comparison](sky-browser.cjs) uses the earlier files from `0e5c0ead26` and the current working copy. It serves both from memory inside Playwright. The last two commands reuse the garment study's size table to count optional clips separately.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-sky-codec"
node --test test/stars.test.mjs
node "$study/sky-browser.cjs"
$env:OUT = Join-Path $env:TEMP "coastal-sky"
New-Item -ItemType Directory -Force -Path $env:OUT | Out-Null
Copy-Item "$study/../2026-12-29-sleeve-playback/sizes.csv" $env:OUT
python -B "$study/../2026-12-29-sleeve-playback/budget.py"
```
