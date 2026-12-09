# Duh, round two: where he rests on a phone, how smooth his pieces are, and a stage for each (December 8, 2026)

**What was being decided.** Sirui's go-ahead at 6:30 PM on December 8, "Start Duh's round", on the coordinator's brief: on a phone, Duh at rest must be wholly inside the visual viewport and cover no face, no words, no control and no other floating thing; when no such place is free he waits half behind the bottom edge on purpose, eyes above it, a peek and not a clip. No piece may hold a frame longer than 33.4 ms on a phone slowed four times. Each piece gets a stage on the studio page.

**The pictures.**

The peek on the blog index at 390 wide: no clear place on the screen, so he waits half behind the bottom edge where the strip he shows covers least, his eyes above the edge and his mittens on it:

![The peek on the blog index](peek-blog.webp)

Six of the eighteen pieces as six moments each, drawn at 2x, with faint ghosts 0.12 s and 0.24 s earlier so the arc of the motion shows:

![Six pieces in six moments](strips.webp)

**What was measured.** Seven pages (home, the portfolio post, the Don Norman post, the blog index, a project, publications, the CV) at 390x844 and 360x740, eight scroll positions each, with Duh's own drawn pixels (the canvas's alpha) against the page. Before (main): he sat over words at fourteen of the fifteen page sizes, at up to 7 of 8 positions (up to about 1,100 px²), over controls at six of the fifteen page sizes (up to 577 px²), and once over the screenshot of his homepage, portrait and all, in the portfolio post at 360. After: every position where he is fully out covers nothing and is wholly inside the viewport; everywhere else he peeks. A peek covers no fixed thing; where some place along the bottom edge is free of controls and faces it takes one, and where none is (a full-width button such as Contact or Older, a publication card, a screenshot across the column) it covers the least any place could, except at four of 113 positions, where it covers 21 to 435 px² more than that least. The tables: `rest-before.md` and `rest-after.md`; the frames: `perf-merged-table.md`.

**What was learned and chosen.** (The model's own reading.) The corner seat of round one sat over words; the peek is the seat that is always free. It is chosen on the strip he shows, with a link that wraps counted as its line boxes, and he keeps his plain round form while peeking. Round one's 66.7 ms frame in the long look was a full measure of the page landing inside a piece; a piece is now not interrupted to measure the page (a change waits for it to end, at most 4 s; a scroll is measured at once), the measure reads each paragraph's lines once, and the studio writes only what changed. The frame table was taken while other builders' browsers shared the machine: every piece has a round at 33.4 ms or less, and the long frames that remain move between rounds and land in a few lines of arithmetic, which is the host, not the page. The chapter pill (not Duh's) covers words at 31 of the 34 positions where it shows on the portfolio post at 390, up to 24,779 px²; that is for a separate decision.

Branch `work/duh-round2-20261208`. Contact sheet, tables, frames and the scripts that made them (`measure.cjs`, `perf2.cjs`, `perf-table.cjs`, `strips.cjs`, `sheet2.py`, `probe-*.cjs`, `profile.cjs`): `C:/dev/site-takeover-worktrees/tools/out/duh-round2/`; the measure and frame scripts are copied here too.
