# The paper figures and the explanations

December 25, 2026. Open [DesignWeaver](/projects/designweaver/) or [What Happened and Why?](/projects/what-happened-and-why/) from the publication list. Both addresses now hold the paper, its example and its citation. The [previous pass](../2026-12-25-one-paper/README.md) got the address right but displaced the overview figures and hid the references.

## What stayed in the opening

The two existing vector drawings stay intact. A reader can step through their captions, play and pause the guide, or open the original paper figure. The guide is a separate outline. Reduced motion keeps the manual steps. With scripts off, the overview, captions, study table, abstract and BibTeX are visible in the document.

![DesignWeaver with its original brief, prompt box and gallery](designweaver.webp)

![The workshop paper’s CAD illustration and three captioned steps](workshop.webp)

## What the reader can try

A chair label and its tag control one selection. Try changing the frame. Check which words change in the prompt. The initial example comes from the talk. The editable sketch makes a sentence locally.

![Bamboo and metal selected directly on the sketch](chair.webp)

The two rows each hold five high-novelty examples. Matching columns have no special relation. The word counts refer to the printed prompts. The means below cover the full study. Notice P42’s request for a chair without legs.

![Two sets of selected chairs, prompt fragments and the study means](study.webp)

The desk lamp illustrates the workshop proposal. Changing the answer changes both the repair and the question a team could test. Skipping leaves the designer’s reason unknown.

![Following the finish choice from Undo through the proposed test](undo.webp)

## How to check

At 1440 and 1280, open the right rail and check the gap to the 64rem column. At 768 and 390, the links sit below the opening. Follow Cite, read the full entry and copy it. The original high-resolution interface image has an explicit link. Hovering reuses the responsive image already decoded by the browser.

Against an owned preview with `NO_WEBSERVER=1` and `VISUAL_BASE_URL` set, run the following from the site root.

```powershell
node test/visual/paper-drawings.cjs
node test/visual/trace-episode.cjs
node test/visual/designweaver-results.cjs $env:VISUAL_BASE_URL
node test/visual/paper-navigation.cjs
```

The captures are from Chromium at 1440 pixels. The evidence directory on the Windows machine is `tools/out/20261225-showcase` under the site worktrees folder.
