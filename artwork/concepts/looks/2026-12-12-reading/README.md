# A chapter beside the orange

December 12, 2026 · [The portfolio guide](https://dylantao.github.io/blog/2026/build-your-portfolio-website/)

Try tracing the address from a GitHub account to the published page. Scrolling back to the previous box used to bring the chapter switch up across the arrow. It now fits beside the orange home link. The count opens the list, with the current chapter in view. On a wider tablet the title fits too.

| Before                                                                | Reading                                                                   | Choosing a section                                                                |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ![The floating control covers the arrow to the last box](before.webp) | ![A section count beside the orange leaves the arrow clear](reading.webp) | ![The five sections open below the bar with How it works selected](chapters.webp) |

## What changed on the phone

The guide was sampled at 40 positions in each direction. A wheel event preceded each jump. Text rectangles were compared with the closed button in the reading area below the existing fixed header. At 390 px the old button touched words on 29 of its 34 appearances going up. At 768 px it touched words on 29 of 36. Both buttons disappeared on the way down.

The new control stayed inside the header throughout the same test at 320, 360, 375, 390 and 768 px. The first try wrapped the menu onto another row at 320 and made the switch too narrow at 768. The revised button has at least 44 px in each direction. The list covers the article only when a reader asks to see it.

[The old inline outline script](blog-post.js) watched a disclosure element the site no longer renders. The headings still work without JavaScript.
