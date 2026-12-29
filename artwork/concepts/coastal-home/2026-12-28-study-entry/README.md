# What belongs in the first view?

December 28, 2026 · La Jolla · Windows PC · local main

Sirui asked for a faster house that keeps its detail. I opened the house at six hours. The bath was missing its stone rim. The trace showed a library arriving instead.

![The first view of the bath. On the left water stops at a plain brown band. On the right a ring of stones sits above it.](onsen.webp)

## Before the camera knows the room

The camera starts in the study. It moves when Sirui arrives. By then the loader had already asked for the library. Now it starts the scheduled room’s small files alongside the furniture and checks the room again when Sirui arrives. I held him back in a browser test and changed the clock from a soak to a quiet evening. The lounge opened with books and firewood. The bath surround stayed out of the picture.

![Each row shows before, after and a fivefold difference. From top to bottom the views are the study, bedroom, kitchen, gym, lounge and bath. Only the lounge and bath visibly change.](six-rooms.webp)

[The twelve arrivals](arrivals.csv) were fresh desktop Chromium launches on the same PC at 1440 × 1000, with reduced motion, Lizard and the same local time in each pair. The trials isolated the room change before the paper covers below. The four black comparisons match pixel for pixel. A stack of logs appears at the back of the lounge.

The last detail file arrived a median 996 ms earlier across the six pairs. The bath used 40,720 bytes of detail geometry in place of 127,836. The lounge needed both files. The click-to-picture medians were 20.24 seconds in both runs. One pair per room tells me what I can see and which files arrived. It leaves the question of a faster startup open.

The byte column counts only detail models consumed by the loader. The download and lighting times start at controller startup. The wait to ready and the longest gap between animation frames start with the press on 3D. The last column measures the mean absolute difference per colour channel on a scale of 0 to 255.

## The papers on the desk

The two sheets used to share the same diagram. I could lift one with a mouse. With a keyboard the only way to choose it was inside the editing tools. Now in Cave study I can open Rooms and tab straight to either published project. On the desk the chair and the reply inside an Undo arrow come from the projects’ own drawings. Lifting a sheet puts its link in the clock’s place until I put it down.

![The study menu, DesignWeaver and What Happened and Why? on an emulated phone.](papers.webp)

I checked both sheets at 1440, 1280, 768 and 390 pixels wide. In full screen at night, Enter on the raised paper and a tap on the room menu both reached What Happened and Why?

The scripts, full frames and timing logs are on the PC at `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-study-entry/`. The phone views are emulated.
