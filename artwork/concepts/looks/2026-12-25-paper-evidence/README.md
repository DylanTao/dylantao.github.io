# Reading and citing the papers

December 25, 2026. The first [prompt comparison](../2026-12-25-reading-prompts/README.md) made the examples inspectable. It left a navigation problem at the top of the page and a question inside the lamp drawing. If I choose “Shape”, am I asking to change it or keep it?

## Where the guide sits

![The guide beside the title and the narrower teaser](before.webp)

![The guide centered in the left margin beside a full-width figure](after.webp)

At 1440 × 1000, the article starts at x = 208. The guide now centers on (104, 500). The left edges of the short dashes stay put as the active mark moves. On a smaller screen the same links follow the opening. The keyboard check covers seven widths from 320 to 1920 px, including a browser with a classic scrollbar.

We moved the steps under each teaser. The drawing grew from 720 to 1024 px across at this width. Both keep the paper’s proportions. Matching the line lengths in the original had widened some DesignWeaver labels by 11% and narrowed “Undo” by 18% in Chromium. We adjusted the type size inside those same lines on the project pages. The source figures and the cards keep their artwork. The larger diagram costs a little more scrolling before the abstract.

## What a person can do

![The workshop paper with a reply and return arrow in its title](question.webp)

The chair still carries a tag. For the [workshop proposal](/projects/what-happened-and-why/#when-to-cite-heading), the return arrow now carries a reply. Keep the round shade, keep the green or pass. The third lamp and the team’s question both follow the answer. Passing restores the original and leaves the reason unknown.

![On a phone, keeping the round shade returns a copper dome](lamp.webp)

[IdeaBlocks](https://ideablocks.kixlab.org/) connects a design problem to an example the reader can try. [Contexty](https://contexty.kixlab.org/) makes the motivating question easy to find again in the findings. Here the reader first edits a chair and then sees a specific participant’s choices.

![An example reconstructed from the chair study, from suggested tags through the brief to typed measurements](edits.webp)

[DesignWeaver §6.1.2](https://arxiv.org/html/2502.09867v1#S6.SS1.SSS2) describes P24’s edits. The drawings reconstruct that account. The gallery contains other participants’ actual examples. The table pairs [prompt and image similarity](https://arxiv.org/html/2502.09867v1#S6.SS2) so the opposite directions are legible. The paper does not isolate prompt length as the cause.

## What a citation can support

Each citation pairs an author–year example with its limit. The [chair guide](/ai/papers/designweaver.md) locates the group results. The [workshop guide](/ai/papers/what-happened-and-why.md) points to the proposal and open questions in the [workshop paper](https://herding-cats-ws.github.io/2026/papers/p02.pdf). The HTML, AI profile and plain text share reviewed fields. A script-free browser check followed the links from both project records and matched the examples. A citation count or a search ranking would need separate evidence.

## When the type arrives

The delayed-font check holds real font requests for 900 ms on cold visits. It also changes the look with the two display faces delayed beyond the chooser’s 400 ms wait. The numbers below are changes in heading height, in CSS pixels, in Windows Chromium. Each row had the same result on entry and on a deliberate change.

| Page and width                   | Look        | Before | After |
| -------------------------------- | ----------- | -----: | ----: |
| Portfolio guide at 390 px        | Field notes | −35.02 |     0 |
| What Happened and Why? at 390 px | Silkscreen  | −32.36 |     0 |
| Portfolio guide at 1440 px       | Silkscreen  | −45.32 |     0 |

On Windows, Times New Roman is closer to Newsreader’s width than Georgia for the guide title. A condensed local Bahnschrift face holds the space for the Silkscreen title. Other machines keep their available fallbacks. The guide’s shorter introduction puts the advice and Scott Klemmer’s credit together. Its first figure used to move 27.53 px as the paragraph rewrapped at 390 px.

Across 54 checks, all three titles kept their height and each first figure kept its vertical position between the delayed and loaded frames. That covers seven cold looks and two changes of look on each page at both widths. The interval before first paint remains open under Y15.

Run [the font check](title-load.cjs) from the site root with the Docker preview on port 8080. It saves the waiting and loaded frames along with the layout measurements. The stage drawings use one brief entrance when motion is enabled. With motion paused, reduced or scripts off the finished drawings remain visible.

```powershell
$env:CASES = 'realistic,cosmic,field-guide,pencil,paint,thermal,silkscreen,switch-field-guide,switch-silkscreen'
$env:CHECK_TITLES = '1'
node artwork/concepts/looks/2026-12-25-paper-evidence/title-load.cjs .jekyll-cache/visual-qa/slow-type
```
