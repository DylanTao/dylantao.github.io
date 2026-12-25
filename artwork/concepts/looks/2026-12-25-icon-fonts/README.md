# How much does a handful of icons cost?

December 25, 2026 · `work/perf-1225`, based on `04d5dab20`

Sirui asked to “keep improve the quality and performance”. The small arrows and badges on DesignWeaver brought in a 113,108-byte solid icon font. Home also needed the brands and academic fonts. Keep the actual drawings and ship the frequently used glyphs first. A browser that needs an extra icon can still load the complete original family. That visit can cost up to 8,376 additional bytes for the three subsets.

![Three first visits with the original fonts and then with the site subsets. Home falls from 282,068 to 8,376 bytes, Publications from 180,980 to 6,708 and DesignWeaver from 113,108 to 4,020.](bytes.webp)

The bars count response bodies for the three icon families on a fresh visit. The number of required font requests stayed the same. The two stylesheets together gained about 223 bytes after gzip at level 6 with LF line endings. Other fonts, headers and page resources fall outside the comparison. Compression on a public server, cache hits and paint timing may differ.

![Original icons at left and the site subsets at right. The last row exercises four icons added after loading.](icons.webp)

The top grid tests the 48 CSS names. The lower row adds a frog, Linux, ORCID and a regular star on the fly. The first three fall through to the original fonts and the regular style remains untouched. With the small files deliberately blocked, Publications still rendered the same screen and grids. All original credits and the font license travel with the [renamed subsets](../../../../assets/fonts/site-icons/OFL.txt). Replacing the checked-in Academicons stylesheet from upstream requires preserving its final local rule.

## Evidence

[Measurements](requests.csv) cover Chromium at 1440 × 1000 and 390 × 1000, and WebKit at 390 × 1000. Each browser used fresh contexts at reduced motion with fixed local time, external requests blocked, and no service worker. The Docker preview supplied the pages. Playwright swapped only the relevant stylesheets and font files and suppressed live reload.

Each of the three affected first screens matched pixel for pixel after the fonts settled. Icon positions and sizes matched and no page exceptions occurred. The desktop controls (blog, post, CV and project index) fetched zero bytes for these families in both runs. The project index differed by 3,364 pixels within the animated Physion thumbnail at the bottom of the viewport (x 66–474, y 955–999). The other controls matched. In the CSV, `screen`, `icons` and `dynamic` count changed pixels. Blank cells indicate an untested grid. The single local visits support a byte comparison only.

The full comparisons are in `C:/dev/site-takeover-worktrees/tools/out/20261225-icon-fonts/`. See `28b4ca075`.

## Repeat from the repository root

Use the site's installed Ruby bundle, Playwright with Chromium and WebKit, and an existing Docker preview at 127.0.0.1 port 8080. The optional font audit requires fontTools with Brotli support. Run the generator with `write` to refresh the subsets after changing the selected names or source fonts.

```powershell
$dir = 'artwork/concepts/looks/2026-12-25-icon-fonts'
$out = '.jekyll-cache/visual-qa/icon-fonts'
python bin/subset_site_icons.py check
node --test test/site-icon-subsets.test.mjs
bundle exec ruby "$dir/compile.rb" "$out"
node "$dir/compare.cjs" "$out"
node "$dir/chart.cjs" "$out"
magick.exe "$out/bytes.svg" -quality 93 "$dir/bytes.webp"
magick.exe montage "$out/chromium-1440-publications-base-common.png" "$out/chromium-1440-publications-local-common.png" "$out/chromium-1440-publications-base-dynamic.png" "$out/chromium-1440-publications-local-dynamic.png" -tile 2x -geometry +5+3 -background "#eee" -define webp:lossless=true "$dir/icons.webp"
```

The original run used the Docker Ruby bundle with the worktree Sass passed through standard input. Full frames, CSS and response logs are in `C:/dev/site-takeover-worktrees/tools/out/20261225-icon-fonts/final` on the capture PC.
