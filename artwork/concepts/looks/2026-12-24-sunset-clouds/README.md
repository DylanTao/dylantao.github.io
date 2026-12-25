# Two clouds at sunset

December 24, 2026 · N23 · `work/lamp-1224`, from `767466d86`

Sirui wanted a “faint cloud pink and orange-ish” near the reflection he liked. I kept the sun, its waterline and all three reflections in place. Two short banks sit behind the sun, low on the left and high on the right. At phone size they read as two narrow marks of light. The enlargements show how little room there is for another detail.

![The mark and the name at six times in two viewports, with the same pixels enlarged four times. Seven looks and six positions of the clouds follow.](sheet.webp)

## What changes

The sun arc that moves the page's glow runs from 8% to 92% and back. The last two percentage points on either side of the evening turn give the clouds their strength. On this winter day opacity reaches 15% at the start of golden hour, 57% at sunset and 60% at the turn. This follows the arc through the seasons. It is an approximation of twilight. Dawn, noon, night and the initial page before the arc loads have clear skies.

| Look          | Existing mark and decision                                                                                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Photoreal     | The gradient orange and blue waves already take light from the page. The same water blue cools the tops, with rose in the middle and the current sky mixed into gold underneath. |
| Field notes   | The orange sits on a tinted sheet. Leave two still marks in its current ink.                                                                                                     |
| Graphite noir | The grey sun and waves get two quiet pencil marks in `--graphite-quiet`.                                                                                                         |
| Brushwork     | The orange sits against a warm ground. Keep each cloud to a single tapered dab in the current paint.                                                                             |
| Cosmic cel    | Keep the orange and waves. There is too little room for a separate outline and printed dots.                                                                                     |
| Silkscreen    | Keep the flat accent disk. The paper left clear beside it separates that ink from the waves.                                                                                     |
| Thermal print | Keep the orange and waves. The two shapes would read as extra heat sources.                                                                                                      |

Photoreal waits for discovery, then each cloud drifts up to 1.75 drawing units and back once, over 44 and 58 seconds. The existing pause and hidden-page rules hold both. Reduced motion keeps them still. Increased contrast and forced colors leave them out. The change adds no script, timer, file request or saved preference.

## Check

[The capture script](check.cjs) ran in one Chromium process on the Docker homepage. Playwright substituted the logo and stylesheet from a local production Jekyll build. Each control sets only the cloud opacity to zero. The sheet enlarges the original pixels without smoothing. Its motion strip seeks the two paused animations with the water held steady. The clock uses December 24 in La Jolla. The script also checks 1280 × 800 and 768 × 1024. To repeat against a built site, set `VISUAL_BASE_URL` to its local base including `/al-folio` if used, then run `node artwork/concepts/looks/2026-12-24-sunset-clouds/check.cjs` from the repository root.

Across [31 comparisons](samples.csv) the name retained its pixels and the lowest sampled name contrast was 10.29 to 1. At sunset the cloud area changed by 30 pixels at 1440 and 26 at 390, counting a channel difference above 8 out of 255. One waterline pixel also differed at 390. The path data matched in every comparison. No cloud pixels changed in any dawn, noon or night pair. The two interaction tests passed at 1440 and 390. These are Chromium captures at device scale 1, including a phone viewport. I did not test physical phones.

The extra markup measured 153 bytes and the compiled CSS 240 bytes with Node's default gzip, 393 bytes combined. This compares the same rendered homepage with and without the new gradient and cloud group and uses `bin/lab_css.rb` on both revisions. These are compressed file deltas. Network transfers depend on the host and cache.

The full strips, measurements, build log and lossless sheet are in `C:/dev/site-takeover-worktrees/tools/out/20261224-house/logo-sunset/`. The direct interaction test lives in [brand-finish.spec.js](../../../../test/visual/brand-finish.spec.js).
