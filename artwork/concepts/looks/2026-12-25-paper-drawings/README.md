# Two edits you can see · December 25

On `work/concepts-1225`, starting at `04d5dab20`. The full-size pictures below are Chromium captures. The source drawings live in `_includes/figures/designweaver-chair.liquid` and `_includes/figures/trace-lamp.liquid`.

## DesignWeaver

The original exercise let a reader combine dimensions and see the resulting sentence. The palette and starting prompt come from [slide 11 of the CHI talk](../../../../assets/pdf/slides/%5BCHI25%20Version%5D%20DesignWeaver.pdf#page=11). The new chair is an illustration for this page. The existing controls now also change parts of the drawing. A second color adds a band so the first choice stays visible. A claim like “eco-friendly” changes only the wording.

[Original palette](before-palette.png) · [Metal frame, two colors and bamboo](chair-palette.png)

## What Happened and Why?

A desk lamp makes a single Undo ambiguous. The sketch changes according to which feature the designer wanted to restore. Skipping leaves the reason unknown. The example interprets the [optional question proposed on page 3](https://dylantao.github.io/projects/what-happened-and-why/what-happened-and-why.pdf#page=3). No participant data is represented.

[Shape](lamp-shape.png) · [Finish](lamp-finish.png) · [Skip on a phone in evening light](lamp-skip.png)

## Check

One Chromium worker used the existing Docker preview with the local project blocks and styles overlaid in the browser. The desktop run used keyboard controls at 1440 × 1000. The 390 × 1000 evening run used touch and reduced motion. Both showed visible changes in all five drawing comparisons. Reset restored the chair’s computed fills and opacity, starting sentence and first-tag focus. The first evening capture exposed light labels on cream paper. The final check verifies the labels use the drawing’s dark ink.

Run `node test/visual/paper-drawings.cjs` from the repository root with `NO_WEBSERVER=1` and `VISUAL_BASE_URL` pointing to an integrated preview. It saves captures under `.jekyll-cache/visual-qa/paper-drawings/`. The original comparison captures were made in the `concepts-1225` worktree under `.jekyll-cache/visual-qa/concepts-1225/`. This check covers interaction and layout in Chromium. The integrated Jekyll build and full route matrix belong to the site checkpoint.
