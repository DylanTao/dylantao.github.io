# Keeping the last chapter in sight

December 28, 2026 · `work/reader-1228`, starting at `92cf65f51`

I went to the credits of [Prototyping to understand humans](https://dylantao.github.io/blog/2026/prototyping-to-understand-humans/) and made the window shorter. The heading stayed put, but the link to the chapter I was reading disappeared.

![Two crops of the same chapter at 1280 by 540. The old list on the left cuts through Related notes. On the right all ten links fit and Credits and references is highlighted.](reader.webp)

The previous rail kept 80 pixels clear at each end. Below the fixed header I kept a 12-pixel gap, letting the links use the space at the bottom. At 1280 × 540 the bottom of the last link used to be 62 pixels past the edge on the blog and 42 pixels past it on [Making the 3D home fast](https://dylantao.github.io/projects/graphics-performance/). Both now fit, and both headings stay 180 pixels from the top of the window.

At 1280 × 460 the list needs to scroll. Only the rail moves to reveal the current link, and it waits while someone is using its links. A jump takes the heading’s scroll margin into account so the previous chapter doesn’t stay selected.

I compared the local pages in Chromium with reduced motion and the evening theme, loading the candidate script and compiled Sass over the existing server. I also checked heading focus and the URL after jumping to the final chapter at widths of 390, 768, 1280 and 1440 pixels. The short-window regression is in `test/visual/navigation-motion.spec.js`. Full-size comparisons stay on the PC in `C:/dev/site-takeover-worktrees/tools/out/reader-1228/`.
