# The first seconds, measured (December 10 and 11, 2026)

**What was being decided.** On December 10 Sirui set the aims for the site's speed: "we really need everything to run super smoothly", for "normal common site visitors, as either using a PC or laptop", without over-optimising. He asked for the work as steps by difficulty: "you can pick and implement the simple, easier hanging fruit", and "each model can take a step and then iteratively improve". That afternoon, on the new MacBook: "keep working i guess". This entry holds the first rung of that ladder ([todo.md](../../../../docs/todo.md#december-10-speed-polish-and-reach-as-a-ladder-by-difficulty), steps Y2, Y3, Y4 and Y7). The question was where the first seconds of a page go on an ordinary laptop, and which small changes the same numbers prove.

**The pictures.** All of them come from the MacBook (Apple M6, Chrome for Testing 145): the site built as the deploy builds it and served from the Mac itself, a first visit with an empty cache, 10 Mbit/s down, 40 ms a request, 1440 by 1000, the median of three loads.

The time to the first paint of six pages, before any change, under four ways of drawing the page (`first-seconds.csv`):

![Time to the first paint by how the page is drawn](first-paint-by-condition.webp)

The first three seconds of the six pages before any change, one picture every 0.3 s, with the processor slowed six times. A grey frame is still blank:

![The first three seconds of six pages](first-three-seconds-before.webp)

How much of the one stylesheet each kind of page uses (`main-css-pages.csv`, `main-css-families.csv`):

![How much of main.css each page uses](main-css-use.webp)

The six pages before and after the day's four changes:

![Before and after](before-and-after.webp)

The Publications page at every tenth of a second, before above after. Before, the search box jumps at 0.9 s and the letters change twice as the fonts arrive:

![Publications, before and after](publications-before-and-after.webp)

Also here: `one-off-values.csv` (colours, type sizes, corners, timings and spacings written by hand in each Sass file), `opening-3d.csv` (the 3D home from the click to ready) and `draw_figures.cjs`, which drew the three plots from the CSV files.

**What was learned and chosen.** Measured:

- Slowing the processor six times adds about a tenth of a second to the first paint (0.43 to 0.53 s becomes 0.47 to 0.62 s). Taking the GPU away adds nothing more. Sending the page's drawing through SwiftShader, a software stand-in for the GPU, adds two to five seconds, while the page itself is ready at 1.2 to 2.8 s.
- A reading page waits for files and not for script: long tasks block at most 0.18 s of a load on the slowed processor. The two Inter files were 498 KB of the 846 KB that a first visit to the CV fetched.
- `main.css` is 731.5 KB (116.6 KB as sent). The home page uses 16% of it and a blog post 8%.
- The 3D home is ready 5.7 s after the click as the Mac is, and 13.0 s with the processor slowed six times. It fetches 4,612 to 4,780 KB in 255 requests, which alone take 3.8 to 3.9 s at 10 Mbit/s.

Chosen, each with the same number before and after (processor slowed six times):

- The blog index showed a 1,672 KB picture about 50 px wide. It now asks for the 40 KB copy the build already makes: the page fetches 852 KB in its first 8 s instead of 2,484 KB, and stops changing at 1.3 s instead of 2.5 s.
- The Publications view switcher keeps its place while it waits for its script: layout shift 0.129 to 0.000.
- Every page's top padding is the top bar's height from the start, so no page drops by 3 px (13 px on a phone) after it loads: layout shift 0.002 or 0.003 to 0.000 on five pages.
- Inter is served as a small file with the characters the pages use (94.0 KB upright, 101.0 KB italic) and the whole files only where a page needs them, which 4 of the 115 pages do (three record pages with Greek letters and superscripts, and Light Paths with a √ in its chart). On its own this change takes 302 KB off the first 8 s of five of the six pages (145 KB on the blog index, which shows no italic), lets the pages stop changing 0.1 to 0.4 s sooner, and brings Inter in place of the stand-in font 0.26 to 0.81 s after the first paint instead of 0.59 to 1.17 s. The first paint stays where it was, within 0.03 s.
- The small files draw every one of their characters exactly as the whole files do, at one and at two device pixels a pixel: 0 of 51 million pixels differ (`bin/compare_font_drawing.cjs`). Whole pages agree too: of six pages and Light Paths and a graphics record, at 1440 and 390 px wide, 12 of 16 are identical; the home page at both widths and Publications on a phone differ no more than each differs from itself when photographed twice (something on each keeps moving); and Light Paths differs in 3 pixels of two tick marks by 1 to 3 levels of 255, on the Mac's GPU only (drawn in software, 0).

Tried and not kept: a preload of the whole upright Inter file. Pages stopped changing 0.5 to 1.0 s sooner on four of the six, and the first paint came 0.1 to 0.3 s later on all six. Then a preload of the small upright file: at 10 Mbit/s the first paint came 0.06 to 0.11 s later on all six pages while four stopped changing 0.4 to 0.7 s sooner; at 50 Mbit/s and 20 ms, 0.00 to 0.06 s later against 0.1 to 0.2 s sooner. A trade, not a gain, so it waits for the design of the loading moment (Y15).

The rest of Y4, on December 11, timed on the home page only (processor slowed six times, three loads each; the `y4-` rows of `first-seconds.csv`). A preconnect to `cdn.jsdelivr.net`, the outside host whose scripts the page runs (three, deferred, named in its own markup), changed nothing: first paint 0.532 s (median) against 0.520 s and 0.528 s without it, timed before and after, and the page stopped changing at 1.5 s each time. This test could not show a saving in opening a connection anyway, because its slowed connection delays each request and not the handshake. A modulepreload has nothing to fetch for the first screen: the desk's module imports nothing, and the 3D scene's modules are fetched when a visitor opens it (Y11, Y13). Found on the way and removed: every page asked Google Fonts for Material Icons, which no page and no search action draws. Without it the home page makes 144 requests instead of 145, contacts one outside host fewer, and keeps its numbers (first paint 0.520 s, settled at 1.5 s).

A mistake, and what it taught. The first cut of the small files dropped the glyph names (fontTools' `glyph_names=False`), and its proof drew only at two device pixels a pixel. Whole pages photographed at one showed letters shaded differently, up to 108 levels of 255 on single pixels, though every outline, advance and kerning value was the same. Only the glyph names brought the pixels back, for 4 KB a file; the browser's reason is not known. The proof now draws at both densities, each file alone in a fresh browser.

Claude's reading, not measured fact: the audit's "busy laptop" condition (processor slowed six times, GPU in software) mostly times SwiftShader on this Mac, so an ordinary laptop is better stood for by the slowed processor with the GPU left on. After these changes `main.css` (117.5 KB as sent) is the largest file of a first visit to five of the six pages (on the blog index one picture of 153 KB is larger), which is the argument for splitting it (Y12). The 3D home's opening is the place where fetching before the click would be felt most (Y13).

**Where it is.** The changes, the tools and their tests are in the commit that adds this entry, on `main`. Tools: `bin/measure_first_seconds.cjs`, `bin/measure_css_coverage.cjs`, `bin/find_layout_jumps.cjs`, `bin/count_one_off_values.cjs`, `bin/subset_inter.py`, `bin/compare_font_drawing.cjs`, `bin/list_font_fetches.cjs`, `bin/compare_site_builds.cjs`. The numbers and how to read them: [performance-notes.md](../../../../docs/performance-notes.md#december-10-2026-the-first-seconds-of-the-pages-macbook). The full-size sheets for every page and pass were written on the MacBook under `.jekyll-cache/first-seconds/dec10/`, which git does not keep; `node bin/measure_first_seconds.cjs --cpu=6` on a built folder makes them again.
