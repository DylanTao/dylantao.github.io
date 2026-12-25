# The reading position

On December 24 Sirui asked about “the shade there” on the side navigation helper. An evening page made the problem easy to see. A second highlight appeared when the pointer moved to another link.

![Evening and noon, each with the original rail on the left and its replacement on the right](positions.webp)

One wash belongs to the section being read. A taller mark identifies it without relying on colour. Hover changes the lettering. The home page no longer measures the rail on every scroll at widths where it stays hidden. Section changes still reach the AI reading view.

## A wrapped chapter

![Overlapping chapters and their separate rows in the same article](chapters.webp)

The chapter labels sat outside the layout. When the titles opened, each row grew to a fixed height that could not contain three lines. The titles now set their own row heights even while closed. Clipping limits the closed hit area to the strip around the marks. Very long lists can scroll within the window.

The minimum foreground contrast in the 1840 × 1000 Chromium samples was 5.33 to 1 for home links and 11.15 to 1 for article titles. The smallest contrast for a mark was 3.91 to 1. The closest consecutive article titles were 12.98 CSS pixels apart. These are computed colours in the four default times of day with the third row hovered.

## Recheck

Run the “chapter rail sits in the margin” case in `test/visual/interactions.spec.js` on the research skills post and both project layouts. It compares dash positions before and after keyboard focus, checks the gaps between titles and checks clearance from prose. The first-paint case in `test/visual/footer-coast.spec.js` covers the wide home rail. The source captures, script and computed rows are on the PC under `tools/out/20261225-light/` in the site worktrees area (`rails3.cjs`, `nav3-rows.json`, `nav0-*` and `nav3-*`).
