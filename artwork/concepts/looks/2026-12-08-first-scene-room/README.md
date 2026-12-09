# Room in the first-scene budget (December 8, 2026)

**What was being decided.** The 3D home's first-scene transfer budget (`test/test_coastal_assets.py`, under 4 MiB) had 1,966 B of room left, and several waiting scene jobs (the rooms' lamps at twilight, a glass panel, two looks) could not merge. The director asked for at least 60,000 B of room without changing what a visitor sees or when they first see it.

**The pictures.** The opening picture of the 3D card in the default look, scene clock paused as the visual tests pause it, before and after, at 1440x1000 and 390x844. Pixel difference: 0 at both widths.

![Opening picture before and after](opening-before-after.webp)

The sixteen scene modules now left out of the count, with what each frees once compiled (`freed-modules.csv`):

![Modules left out of the first-scene count](freed-modules.webp)

**What was learned and chosen** (the builder's reading). A request log of a default-look visit showed eleven counted modules never fetched at all (research and lab code, the hinterland, the walk worker), and five more needed only by looks other than the one on show. Those five are now fetched by `print-look.mjs` when wanted: the opening look's code before the first frame, the public looks' code in the background after it, so a change of look waits for no download. The fixture lists all sixteen with a reason, and a test fails if one is imported statically by the scene. Counted room: 60,435 B. The same log found about 357,000 B the budget does not count but the page fetches before the first frame (eight wildlife models, P, three small JSON files): a separate decision.

Branch `work/first-scene-room-20261208`. Originals, request logs, timing and the full table: `C:/dev/site-takeover-worktrees/tools/out/first-scene-room/` (`first-scene-table.md`).
