# Reading the prompts

December 25, 2026. The previous [paper walkthroughs](../2026-12-25-paper-tour/README.md) offered a phrase from each prompt. A reader could see “25 words” but only read a handful of them. On [DesignWeaver](/projects/designweaver/#results), move across a row to read all five. Pick one to keep, then explore the other row. Escape clears the preview. Touch and keyboard selection use the same radio buttons.

## From a word count to a chair

![The word and design term means plotted on the same scale](words.webp)

The averages describe the study groups. The [gallery](../../../../assets/img/project_pics/designweaver/finding_novelty_gallery_.jpg) shows five examples from each group. The earlier capture called them the top five. The [paper](https://arxiv.org/html/2502.09867v1#S6.SS2) only identifies a top three, so the revised caption leaves out the ranking. The dots count words in the printed prompts. A hyphenated word counts once. Each line holds fifteen dots. A single responsive image supplies all ten crops.

![The two selected prompts remain visible together](chairs.webp)

## What stays familiar

Both openings use the existing site type, a small orange illustration and the original teaser. A chair back shaped like a tag and a lamp encircled by Undo belong to the same family. The left guide follows the CV. On small screens the links stay together below the opening. The abstract follows the overview. The full citation closes the article.

![The opening on DesignWeaver](opening.webp)

![What Happened and Why on a phone](workshop.webp)

![A readable citation and one copy action](citation.webp)

## References and checks

[IdeaBlocks](https://ideablocks.kixlab.org/) places the research problem near the abstract. [Maru](https://maru.kixlab.org/) connects an input to a visible interface change. [Contexty](https://contexty.kixlab.org/) keeps the overview navigable and ends with a copyable reference. The artwork here was drawn for these papers.

The route checkpoint covers both pages at four widths in light and dark themes. The focused checks are in `test/visual/designweaver-results.cjs`, `paper-navigation.cjs` and `reading-effects.spec.js`. They verify the dot counts, persistence, active section, chart scale, keyboard controls, motion preference and copying. The local evidence directory is `tools/out/20261225-paper-reading` in the Windows site worktrees folder.
