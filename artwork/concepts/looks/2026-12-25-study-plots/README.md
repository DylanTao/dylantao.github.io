# Where did the extra words come from?

December 25, 2026. Local main, starting at `24d716c23`.

Two averages pushed a reader straight from word count to chair pictures. They left out the distinction between a new term and another word from the brief, the groups’ spread and three inconclusive results. The new reading order follows a session, the vocabulary, ten examples, the edits between rounds and finally the people judging the chairs.

![The previous two bar charts above the first five chairs](orig.webp)

![The group medians at minute ten on the common 16 minute timeline](session.webp)

![The vocabulary distributions with means, U and SD visible](language.webp)

![Seven ratings on a 390 pixel phone with markers repeated beside the means](ratings.webp)

The circle always identifies the text box. The square identifies DesignWeaver. Both remain next to the means on phones when the heading scrolls away. The means, probability values and links still work without JavaScript. The checkbox reveals the reported standard deviations and test statistics. Keyboard, pointer and touch can move the time cursor. The [CSV](../../../../assets/data/designweaver-findings.csv) uses the same 17 records as the plots. Its `p_comparison` column distinguishes less than (`lt`) from equality (`eq`).

## What came from the paper

Use Tao et al., [CHI 2025](https://doi.org/10.1145/3706598.3714211), and the [version 2 manuscript](https://arxiv.org/html/2502.09867v2) for the measurements. All 15 quantitative images matched the PNG files in the [source archive](https://arxiv.org/src/2502.09867v2). The site’s figures are redrawings with new scales, labels and controls. The paper’s teaser and chair images stay intact.

| Figures       | What the reader sees                                                                                                                                                                                                              |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4             | Prior experience in the study introduction.                                                                                                                                                                                       |
| 7, 9–12       | Five comparisons of word count and vocabulary. Shared and additional terms have separate plots. Their reported averages do not sum exactly to the session total.                                                                  |
| 8             | Approximate medians read at half-minute intervals and rounded to words. The reference runs from pixel 72 to 847, with zero words at row 477 and 100 at 15. The shaded bands were omitted.                                         |
| 13 and §6.3.3 | Five ratings for the tools and two for the resulting images. The last two comparisons have p-values but no reported U.                                                                                                            |
| 14–16         | Curves for similarity and text edits. The labels follow the reported group means, which resolve a reversed direction in one image description.                                                                                    |
| 17            | Six experts rated the selected chairs. The standard deviation for DesignWeaver’s fit to the brief follows §6.2 (1.656). A count of dots on the raster suggested a different spread. Verify against raw ratings before reanalysis. |
| 20–21         | Direct links to the two time-by-time similarity figures in the appendix.                                                                                                                                                          |
| 22            | A dot for each occurrence of the five most common added dimensions. Follow the figure link for all 30.                                                                                                                            |

The [values](../../../../_data/designweaver_findings.yml) come from the results text. The page uses the paper’s tests as reported and the .05 threshold. We did not test new hypotheses or infer raw observations from the graphics. The expert ratings include repeated judgments. Do not treat their U as a test of 52 independent chair averages. Figures 9 and 10 list the two U statistics in the same paragraph, in that order.

## Reproducing the contours

The [manifest](figures.json) records the image hashes. Use the images for figures 7, 9–12 and 14–17, saved as `fig7.png` through `fig17.png` under their respective numbers. In a working directory with the files and manifest, run [recover.py](recover.py) with Python, SciPy, Pillow and NumPy. The [audit](quality.json) reports calibration and error for each curve. The [original contour paths](../2026-12-25-archive-figures/designweaver_curves.json) are now archived. The [next pass](../2026-12-25-archive-figures/README.md) uses the original PNGs. The plot audit and complete profiles stay under `C:/dev/site-takeover-worktrees/tools/out/20261225-plot-audit/`.

We measured the outer half-width of each violin and the colored line of each density. We scaled each curve to its own peak to preserve the shape. Heights across groups cannot be read as counts. At most two adjacent columns disappear under a crossing line. Monotone cubics join the samples. An initial 60 samples per curve took about 45 KB. Keeping the peak and adding samples at the largest error brought this to about 7 KB. Every rounded path stays within one vertical unit out of 60 at the measured positions. This is a rendering check only.

## A suggested repair

The [lamp](../2026-12-25-what-the-log-misses/README.md) asks why someone undid a change. The second example asks what an accepted connection can hide. Slide the lower plate and both holes line up. That second edit is missing from an acceptance count. The misaligned holes illustrate a possibility in the [workshop paper’s CAD example](https://herding-cats-ws.github.io/2026/papers/p02.pdf#page=2). The page makes no claim that participants tried this repair.

![An optional alignment after accepting the proposed connection](joint-aligned.webp)

[Capture script](capture.cjs) uses the local Jekyll site. Full frames stay in `.jekyll-cache/visual-qa/study-dec25/`. The initial two-bar view is from `24d716c23`. The final four frames use the same browser and reduced motion. The controls are also checked with live motion in `test/visual/trace-episode.cjs` and `test/visual/reading-effects.spec.js`.

## Printing the comparisons

The next reading pass put four links in the opening paragraph of Results and moved the download next to the explanation of the tests. The time chart capture above preserves the earlier introduction. The lamp now leads the workshop page, and the example about the joint comes second.

A browser print with background graphics disabled lost the colored means. The site header sat on top of the timeline. A printed checkbox offered no way to see the SD or U values, and only two prompts appeared. The print rules now keep each chart with its legend, put a participant number under every chair and give every prompt its own row. On returning to the screen, the original selections remain.

Run [print.cjs](print.cjs) from the repository root with the same local preview as the capture script. The Chromium PDFs in A4 and US Letter use 10 mm vertical and 9 mm horizontal margins, with page scripts and background graphics disabled. Check for 34 standard deviations, 15 U values, ten numbered prompts and three inconclusive results. Open the workshop handout at the lamp and the joint and check each diagram against its text. The phone-width test in [reading-effects.spec.js](../../../../test/visual/reading-effects.spec.js) catches a narrow layout that kept eight of the ten prompts hidden in print. Physical printer output may differ.
