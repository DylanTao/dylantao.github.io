# What the log misses

December 25, 2026. In the [first workshop walkthrough](../2026-12-25-paper-evidence/README.md), the reader chose an answer and saw three lamps. Another three pictures further down explained the first three. The reader had to advance that diagram to see what a team might test.

![The three lamps and the separate heading below them](before.png)

## Keep the edit history still

[IdeaBlocks](https://ideablocks.kixlab.org/) gives a reader an example to try before explaining the implementation. Here the reader can change the reason for an edit and see which parts of the account survive. The history always says the designer tried a variation and went back. Wanting the original curve and wanting the original green call for different repairs. The question below the drawing changes with the answer. A skipped question leaves the reason unknown.

![A single illustrated desk with two possible repairs and a way to undo both changes](desk.png)

The first phone layout put the drawing after the choices. On a short screen the change could happen below the fold. The second layout puts the lamp between the edit history and the answers, with a dimmer desk at night. If the reader has already scrolled past the lamp, a tap brings the drawing back when it fits above the choices.

![First phone pass with the answers above a bright sheet](first.png)

![Second phone pass with the lamp above the answers and the green restored](phone.png)

## Look past acceptance

[Page 2 of the workshop paper](https://herding-cats-ws.github.io/2026/papers/p02.pdf#page=2) describes how accepting an automatic connection can hide the manual work of fixing geometry. The two offset holes are a new illustration of that possibility. The lamp and the holes are hypothetical examples. The paper proposes a method. Whether an offer to repair an edit helps the designer or the team still needs testing.

![Two plates with off-center holes illustrate a repair after an automatic join](joint.png)

## Reproduce the checks

This pass is on branch `work/whw-evidence-1225`, based on `24d716c23`. [The view script](capture.cjs) saves frames under `.jekyll-cache/visual-qa/whw/`. Run from the repository root with a preview already serving the site. The original frames, intermediate views and temporary rendering scripts stay under `C:/dev/site-takeover-worktrees/tools/out/20261225-whw-evidence/`.

```powershell
$env:NO_WEBSERVER = '1'
$env:VISUAL_BASE_URL = 'http://127.0.0.1:8080'
node artwork/concepts/looks/2026-12-25-what-the-log-misses/capture.cjs
node test/visual/trace-episode.cjs
node test/visual/paper-drawings.cjs
```

The browser checks cover all three choices, keyboard and touch, a replay interrupted by the reader, reduced motion, paused motion and a browser with scripts off. On a 360 × 740 screen, Chromium and WebKit both kept the lamp and all three answers visible after each tap. The checks establish what a visitor can see and operate. They cannot establish how well a visitor understands the proposal.
