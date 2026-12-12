# A place to stay beside a heading

On a 390 px phone, scroll to the first section of [the research skills article](https://dylantao.github.io/blog/2026/research-skills-starter-pack/). Watch the apple beside “Learn to read research papers”. These are the ends of two light-theme recordings at the same scroll position.

| Before                                                                                 | After                                                                    |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| ![The apple just to the right of the two-line heading after a return hop](before.webp) | ![The apple resting in the right margin at the same heading](after.webp) |

The first recording caught something the still misses. The apple walked left from x = 333 to 257, then hopped back to 280. It cleared every letter on the walk. At the end of it, the extra space Duh leaves around a line of text pushed him away again.

In the second recording he changes shape at x = 333 and stays there. Now he checks the room to rest at the end of each possible walk before taking a step. The path can still pass through narrow gaps. Moving him by hand and getting out of the way after a scroll keep their own rules.

[The reading check](../../../../test/visual/duh.spec.js) samples the painted canvas against the live text. It also looks for a correction immediately after an idle walk, roll or hop on an unchanged page, even when the final half-second looks quiet.
