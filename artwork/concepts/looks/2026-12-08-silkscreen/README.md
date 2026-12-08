# Silkscreen, the seventh look: a screen-printed poster of La Jolla (December 8, 2026)

**What was being decided.** On December 7 at 3:35 AM Sirui sent seven two-part travel posters and said the looks were "not too distinctive. Like, I actually don't know which one is mine", and that "this illustrative style with like distinctive fonts might make more sense for you to illustrate page element and then illustrate the 3D and 2D thing". At 11:32 PM he found it unbuilt: "there's maybe now 7 themes". So Silkscreen is a seventh look beside the six, with Field notes kept. The decisions in this job: how the 3D home becomes a print, which display face it sets, how its pages look, how it loads, and what its night is.

**The pictures.** The house from the sea at morning, noon, afternoon and evening, as the print draws it:

![The house from the sea at four hours in Silkscreen](sea.webp)

The same view at noon and at evening in Silkscreen, Photoreal and Field notes:

![Silkscreen, Photoreal and Field notes from the sea](sea-three-looks.webp)

The home page's 3D card at the four hours, a poster with the hour and LA JOLLA in tall capitals under it:

![The home card at four hours](cards.webp)

Pages: the portfolio post and the blog index at noon, Publications at night, and the home page on a phone:

![Pages in Silkscreen](pages.webp)

The night decision: the page in the dark ink with paper type (left, chosen) or the paper kept with the evening inks (right):

![Night: dark page or paper page](night-dark-or-paper.webp)

**What was learned and chosen.**

- Each surface's own colour, and whether the key light reaches it, chooses one of the hour's five inks. A shadow is the next ink, never a darker copy of the colour. The sky is paper with a low band of the light ink, the far hills are one cool shape, and the sea is the cool ink with paper dashes. The speckle is fixed to the sheet, so it never boils, and the picture breaks into bare paper at its edges.
- The posters have no outline. The print draws a dark line only where one form stands in front of another, and `docs/look-worlds.md` was corrected to say so.
- Type: Big Shoulders Display (OFL), chosen from a specimen of Antonio, Six Caps and Big Shoulders Display. Six Caps' small labels break up, and Antonio Light is heavier than the posters' capitals. It is subset to 22 KB and loaded only in this look.
- Night (the model's own reading, from the right-hand picture above): keeping the paper at night turns night into a change of a few inks, and a visitor who chose dark would still get a light page. The dark page keeps night a different place, and the evening print's lamp-yellow windows and sea dashes carry it.
- The first night print laid sea and land in the same cool ink, so the coast disappeared. The land is now a silhouette in the green, the accent (plum) and the dark ink.
- Frame cost (the model's measurement on this PC): with the CPU slowed four times, the home card's median frame was 267 ms in Silkscreen, 250 ms in Photoreal and 250 ms in Field notes over 8 s, which is within the noise of a loaded machine. Unthrottled, all three ran at a 16.7 ms median.

Branch `work/look-silkscreen-20261207`. Originals, with the scripts that made them, are in `C:/dev/site-takeover-worktrees/tools/out/silkscreen/` (`hours/`, `card-v2/`, `pages-v2/` and `pages-v4/`, `night-b/`, `specimen/`, `drawings/`; the notes are in `PROGRESS.md`). The reference posters stay on the PC and are not in this folder.
