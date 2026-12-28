# Where did “no legs” come from?

One person asked for a chair with no legs. Can a reader go from that passage to the study example, read the original words and find the passage again? Can they find the corresponding parts of the interface on a phone?

## What the reader sees

![The P42 chair, its 27 words and a link back to the passage](chair.webp)

![Locating the information button above the original interface figure](info.webp)

![A detail of the dimension palette with the corresponding region marked below](tags.webp)

## Decisions

The example number is a link. Opening `/projects/designweaver/#chair-p42` selects its chair in one row, leaving the comparison in the other row alone. Coming from the finding adds the return link. Sweeping over five alternatives leaves the history alone.

The overview keeps its original proportions, full image and pointer lens. Info, Tags and Prompt follow the published callouts 9, 4 and 3. Enlarging the responsive preview alone blurred the small letters. Each detail now uses the decoded preview while a single crop from the original loads. The three files are 41,202, 53,342 and 29,152 bytes. None loads on entry. The new captions explain the controls even when a label in the illustration is too small to read.

## Checks and replay

Run `node test/visual/designweaver-results.cjs` with the site on port 8080. At 1440, 768, 390 and 330 px check word counts, independent choices, a direct link after reload, Back, the three details and Escape. The 330 px run blocks the crops and uses the preview. With scripts off, a dashed outline marks the linked chair until the reader selects its native radio. Separate captures cover 320 px in the dark theme and 390 px in mobile WebKit emulation. A physical phone remains a separate check.

The source figure, teaser, study prompts and statistical plots are unchanged. The Windows study folder `site-takeover-worktrees/tools/out/2026-12-28-chair-links` holds the baseline, first enlargement, final captures and the crop recipe `make-tiles.cjs`. The baseline follows local revision `7552b9834`.
