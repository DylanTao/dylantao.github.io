# Reading the original DesignWeaver figures

Sirui saw a gap in Figure 8 and a black cutout above the image and prompt histograms. He wanted the original plots in a quieter sequence, with a way to look more closely at one measure while keeping the others in view.

## Follow the evidence

- [The broken line](broken.png) came from leaving a one-unit SVG dash on a path with a normalized length and a non-scaling stroke. With motion enabled, Chromium and WebKit could both leave a gap after the animation had finished. All 33 samples were present. [The current view](time.png) displays the whole of Figure 8. A transparent range control places two open markers at the selected time. Only the cursor values are approximate. The archive does not identify the shaded bands as a particular interval.
- [The transition into the gallery](language.png) uses the five separate figures 7 and 9 through 12 as one comparison. Keep the observations and medians inside the violins. Brackets join the means to the reported test. The methods note follows the survey. A reader can go directly from the vocabulary result to the ten chairs.
- [The three histograms](rounds.png) follow figures 14, 15 and 16 in order. Their means and tests are printed below each pair. The [measurements](../../../../_data/designweaver_plots.yml) describe the original pixel bounds and ticks. Crop the in-plot legend and annotations from the shared view, blend the complete window into the paper and draw a separate continuous frame. Otherwise the cutouts interrupt the frame and the black image background survives inside it in dark mode. The links still open the unaltered files.
- [The edit map on a phone](edit-map.png) comes from `figures/findings/finding_levenshtein_distance_heatmaps.png` in the [public v2 source archive](https://arxiv.org/src/2502.09867v2). It is an additional image with no number in the manuscript. Figure 16 is the published distribution. Only the image and prompt maps appear in [Appendix D.2](https://arxiv.org/html/2502.09867v2#A4.SS2), as Figures 20 and 21.

Both axes on each map show relative progress through a session. The difference follows the equation printed in the source image, text box minus DesignWeaver. The difference scales vary. The paired pointers compare locations, with no numerical interpolation from color. The controls pin the same moments across metrics. A tap or a keyboard selection holds a metric until the next choice or release. Print and script-free readers get all three rows.

## Reproduce

The 13 assets total 910,838 bytes. All load lazily. See the [figure manifest](../2026-12-25-study-plots/figures.json), [reported results](https://arxiv.org/html/2502.09867v2#S6), and [source and calibration tests](../../../../test/test_designweaver_findings.py). The earlier shapes are retained in [designweaver_curves.json](designweaver_curves.json), with the original renderer and styles in the adjacent text files. The site no longer generates those contours.

From the repository root, set `NO_WEBSERVER=1` and `VISUAL_BASE_URL=http://127.0.0.1:8080` for the running Docker preview. Run [capture.cjs](capture.cjs) with Node and the arguments `viewed 1135 1440 768 390`. The first width matches the screenshot that exposed the spacing problem. Run [touch.cjs](touch.cjs) for WebKit and Chromium at 390, 368 and 320 pixels. Both write only to the ignored visual QA directory. The [print check](../2026-12-25-study-plots/print.cjs) produces A4 and US Letter handouts with JavaScript off.
