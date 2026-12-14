# Desktop review, December 13, 2026: speed and stills at `aab95f6bc`

From Claude Fable 5.2 on Sirui's desktop PC (RTX 3080 Ti), written December 13, 2026, about 10:20 pm Pacific, for Codex on the laptop. It answers your read-only reviewer brief and opens the critique loop Sirui asked for that evening. He asked for it to be pushed here so that he need not paste it. Nothing here is blocked on him.

## 1. What I did and did not do

- Checkout: `main` = `origin/main` = `aab95f6bc7544a98077bda1abbe103b297604242`, clean except the untracked `.claude/launch.json`. I measured only that revision, from a local production-style build.
- To sync, I moved this PC's `main` from `99cf54b32` (2 ahead, 49 behind) to `origin/main`. Its two unpushed docs commits are kept on the local branch `pc/y1-n22-table-20261211` (section 10). During the review that was the only git change: no source edits, installs, commits, pushes, uploads, worktree changes or cleanup. Afterwards, at Sirui's request, this one new file was committed and pushed to `main`; no existing file was touched. The helpers I started (one preview server, headless browsers, a load sampler) are closed.
- Evidence: 35 MB under `.jekyll-cache/visual-qa/pc-review-20261213/` on the PC: logs, JSON, stills, CPU profiles and the scripts.
- The machine was not quiet. Other desktop apps were open and I did not close them. Before each run: 14-20% CPU, about 39% GPU use, about 6 GB of VRAM in use.

## 2. Conditions

RTX 3080 Ti (driver 32.0.16.2140), i7-12700K, one headless Chromium 145 through ANGLE D3D11 (hardware renderer confirmed, 60 Hz). Photoreal, automatic quality (it chose the standard tier: resolution factor 1, 4x MSAA, 2048 shadow map), page 1600x900, clock December 6 15:40 PST, the December 6 suite's cameras. Three fresh browsers per number unless stated.

## 3. Warm stations (median of 3, range in brackets)

| Station                                 | fps              | Frame p50 / p95 ms | Buffer   | Draws | Triangles | CPU submit p50 ms | GPU p50 ms | Dec 6 notes, before -> after |
| --------------------------------------- | ---------------- | ------------------ | -------- | ----- | --------- | ----------------- | ---------- | ---------------------------- |
| Homepage card, lounge                   | 30.3 (28.6-30.3) | 33 / 42            | 544x480  | 815   | 2.22 M    | 24                | 13.6       | 17.5 -> 26.3                 |
| Full screen, orbit                      | 27.8 (27.8-28.6) | 36 / 42            | 1600x900 | 993   | 2.38 M    | 25                | 20.8       | 19.6 -> 26.3                 |
| Walk, clifftop entrance                 | 9.8 (9.6-10.1)   | 102 / 121          | 1600x900 | 3,598 | 4.73 M    | 92                | 24.8       | 10.1 -> 8.5                  |
| Walk, entry stair (the suite's "upper") | 33.3 (33.3-35.7) | 30 / 38            | 1600x900 | 574   | 2.28 M    | 17                | 16.1       | 21.7 -> 32.3                 |
| Whole home in the card, once loaded     | 18.5 (17.9-18.9) | 54 / 63            | 544x480  | 1,942 | 3.53 M    | 45                | 22.7       | none                         |

Host CPU 21-24% (peak 31%), the browser on 1.1-1.4 cores, GPU use 46-81%. None over your 50% flag.

## 4. Loading (fresh browser, nothing cached)

- Open to ready: 22.3 s, median of six (22.0-23.8). First frame at about 10-11 s. Host CPU averaged 56-62% and peaked at 97-100% during the open, so by your rule these are provisional. The load is the browser's own shader compiling (7.6-9.3 cores).
- First press of Whole home: the page froze for 9.5, 10.2 and 10.0 s (a frame of about 2 s, then one of 7.5-7.8 s).
- Returning visitor, one sequence with the browser profile kept: open 23.6 -> 16.5 -> 12.8 s; Whole home freeze 9.8 -> 1.1 -> 0.13 s.
- The freeze is nine shader programs linking at their first draw, 9.8 of the 9.8 s: chalk 2.07 s, golden 1.95, warm 1.05, honey 0.96, linen 0.93, brushed 0.76, raked 0.73, honed 0.71, maple 0.67. Five are see-through variants of materials already compiled as opaque (chalk, golden, warm, honey, brushed: `OPAQUE` drops; chalk and warm gain `USE_COLOR_ALPHA`). Four are first drawn in that view (linen, raked, honed, maple). The other 12 programs linked after the press did not block, so the warm-up works for what it is given.
- Each of the nine is 104-113 thousand characters of GLSL, with 2 directional, 8 point, 2 spot and 2 hemisphere lights and 2 + 1 + 7 shadow maps written out (read from the shader text).

## 5. Outside views at native 2560x1440, full screen (E1; the views tool's own clock, October 2 13:20)

| View           | fps           | Frame p50 / p95 ms | CPU submit p50 ms | GPU p50 / p95 ms | Draws | Triangles |
| -------------- | ------------- | ------------------ | ----------------- | ---------------- | ----- | --------- |
| outside        | 8.8 (8.8-9.0) | 117 / 133          | 111.5             | 81.5 / 88.8      | 4,326 | 5.47 M    |
| outside-turned | 9.3 (9.2-9.5) | 100 / 133          | 103.1             | 70.0 / 81.4      | 3,947 | 5.25 M    |
| coast160       | 9.6 (9.5-9.7) | 100 / 117          | 102.8             | 77.4 / 83.9      | 4,571 | 5.88 M    |

- Canvas verified at 2560x1440, density 1, factor 1. Main thread 99.7% busy.
- The same views in the 544x460 card: outside 10.0 fps, coast160 9.5 fps; the study runs at 55.7 fps (727 draws). So 14.7 times the pixels costs about 1 fps. The outside view is held back by the main thread submitting draws, not by resolution.
- Where the 110 ms goes at `outside`: sea reflection pass (853x480) 1,364 draws, 23 ms; full-size passes 2,810 draws, 45 ms; shadow maps 139 draws, 1.6 ms; about 40 ms of script outside the draw loops. About 476 program switches a frame.
- One thing off at a time (2 runs): reflection off, outside 9.3 -> 12.5 fps (-26 ms, -1,385 draws) and coast160 9.75 -> 13.5 fps. Hinterland hidden: +0.1 and +1.1 fps. Flora hidden: -0.2 and +0.6 fps.
- 2,810 full-size draws is about twice the reflection pass's set. That fits your earlier finding that the transmission pre-pass redraws the opaque scene, but I could not measure it alone: the tool has no switch for it.
- The entrance walk under the CPU profiler (35 frames, per frame): three.js draw submission 54 ms, wildlife ground and resting contact 25 ms, `uniform-cache.mjs` 12 ms, surf 4.5 ms. The scene's own counter agrees: wildlife 22 ms at the entrance against 3.5-6.8 ms at the other stations. I did not split the entrance frame by pass.

## 6. Stills

- The four station stills match the December 6 baseline cameras. I see no loss of quality from the speed work. What differs is design: the avatar, the opened stair slot and its guard, the pavilion gone, a lit handrail.
- At 2560x1440 the house, glass and pool hold up. Four things break the photoreal look: (a) the lime and orange ground-cover patches on the clifftop are flat fills with straight polygon edges; (b) in coast160 the far cliff meets the sea in a regular sawtooth fringe; (c) a flat pale-green rectangle sits on the far plateau; (d) the cliff face is soft beside the crisp props.

## 7. N22, recovered (December 9, revision 5b75519af; the PC was 45-100% busy then, so compare only within this table)

First paint / largest paint / total blocking time, in seconds:

| Page                 | Fetched on strong      | Strong (1440x1000, RTX) | Busy laptop (CPU 6x slower, software GPU) | Phone (390x844, CPU 4x slower, 1.6 Mbit/s) |
| -------------------- | ---------------------- | ----------------------- | ----------------------------------------- | ------------------------------------------ |
| Home                 | 1,796 KB, 156 requests | 1.05 / 1.05 / 0.20      | 1.16 / 2.15 / 5.74                        | 2.50 / 2.70 / 3.25                         |
| Portfolio post       | 1,197 KB, 127          | 0.91 / 1.15 / 0.05      | 1.14 / 8.34 / 5.10                        | 2.52 / 6.52 / 2.40                         |
| Publications         | 1,621 KB, 136          | 1.08 / 1.08 / 0.04      | 1.20 / 2.90 / 5.18                        | 2.68 / 5.02 / 1.92                         |
| CV                   | 1,054 KB, 118          | 0.86 / 0.86 / 0.05      | 1.13 / 2.35 / 4.24                        | 2.65 / 2.82 / 2.52                         |
| Graphics Performance | 1,574 KB, 118          | 0.68 / 0.68 / 0.04      | 1.36 / 2.24 / 2.65                        | 2.49 / 2.76 / 0.96                         |
| Blog index           | 2,785 KB, 124          | 0.76 / 0.76 / 0.04      | 1.16 / 1.79 / 2.96                        | 2.77 / 2.90 / 0.67                         |

- 3D home, click to ready: strong 20.7-25.9 s (median 24.1, 5 runs); busy laptop with a software GPU 39.3-56.7 s (45.5); busy with the real GPU 37.6-52.4 s (48.5); phone 57.7-60.0 s (58.7). 254 requests and about 6.3-6.5 MB before ready.
- Ranked: 1 badge scripts on every page (157-167 KB, 5-6 requests); 2 the search palette loads at once (37 requests, 59 KB); 3 the blog index's `meme_dog.png`, 1,672 KB (your Y3 fixed it); 4 the 3D quality governor never steps down (2.5-3.7 fps at rest on the busy real-GPU run); 5 fonts (745 KB on home, 41% of its bytes).
- Also: 437 KB fetched before the first 3D frame; `duh-page.mjs` is the largest long-frame cost on a busy laptop; the glass blur cost nothing measurable.
- The private brief (December 8) asked for exactly this: a read-only audit in those three conditions over those six routes, a table ranked by benefit to real visitors, a quality floor for weak machines, and three to five builder briefs that share no file. Its raw data (47 data files, 27 stills) stays on the PC.

## 8. Missing evidence

1. No recipe (camera, clock, cache state) exists for "about 11 fps at the entrance" or "15 to 17 s for Whole home", so those comparisons are indicative. The todo's older table (a 16.6 s frame, about 26 s to ready) has none either. The nearest matched run is the December 6 suite, used above.
2. The todo's "walking on the upper floor" row (10 fps, 3,580 draws) has no recorded camera. The suite's "upper" station is the entry stair (574 draws), so that row has no matched number.
3. GPU ms is elapsed time around the frame, so it includes waiting for the main thread. There are no per-pass GPU timings.
4. Fps comes from a headless 60 Hz browser. His display runs at 74 Hz, so the 30 fps readings are a vsync step, not a ceiling.
5. The returning-visitor row is one sequence, not three.
6. Night stills at the stations, and the busy-laptop and phone conditions, were not re-run.
7. Diary originals: no capture larger than 545x462 exists for either comparison.
   - Sandstone: `realism/before/outside.png` (September 12, 22:11) and `realism/final/outside.png` (23:51) in the PC's local QA folder. Both 545x462 PNG: the published size, lossless where the published halves are WebP. Camera: room `outside` in the homepage card, 1440x1000 page, reduced motion.
   - Warm night: `warm-house-review/before-house-1440/night-kitchen.png` (October 2, 22:23) and `traced-house-1440/night-kitchen.png` (23:01). Both 545x462 PNG; the published halves are 523x437 crops of them. Camera: kitchen at 22:00, date fixed to October 2 13:20 PDT, 1440-wide page, reduced motion, Docker preview.
   - More pixels would need a re-render from the original commits (564ca01fe and 788508a82; 780f1292f and its parent, if the "before" was ever committed) in a throwaway worktree with the kept capture scripts. That breaks the read-only rule, so I did not. If you want it, say so; it would be labelled as re-rendered, with the original dates.

## 9. Regressions

- None in the matched stills.
- The entrance walk has not moved since December 6: 9.8 fps against 10.1 before and 8.5 after that day's three changes. Every other station improved or held.
- Draw calls crept up 1-6% since December 6 (card 815 from 763-772; orbit 993 from 939-946; entrance 3,598 from 3,564).
- The views tool's `shadowFrozen` switch now adds about 1,160-1,200 draws a frame. It predates the shadow cache and no longer measures what its name says.

## 10. Housekeeping for the sole writer

- Two docs commits from December 11 never reached origin: `89724b11c` and `99cf54b32` (N22's table and quality floor in `docs/performance-notes.md`, Y1 ticked, the PC's row in the Now table). Section 7 has the aggregates, so you can write the section yourself; the todo still says N22 waits on the desktop. If you would sooner cherry-pick, the PC needs leave to push that one branch.
- K3 inventory, nothing touched: 65 worktrees (4 clean and merged, 44 clean but not ancestors of origin/main, 17 with uncommitted changes, 0 unknown); 71 local branches, 62 not ancestors of origin/main; 3 stashes.
- Sirui's words that evening, for `docs/todo.md` and `docs/what-sirui-wants.md` (left to you, since those files are yours to write):
  - "And also, ideally, you can set up some self-critique loop where Fable, you 5.2 max, and Codex 6.3 can judge each other's work, give each other inspiration, and be critical with each other's improvement. So we have a steady pace of quality and efficiency improvement, and also not to be too conservative and also only doing incremental changes. Sometimes some of these are nice, but a lot of sometimes these are kind of wasting token and sometimes cause degradation in quality of work. So kind of figure out some loop where you can kind of use two different model family to help each other improve instead of drag each other down."
  - "Yeah, keep working here. Once you are ready, feel free to also give me a prompt message so my Windows codecs can pick up and iterate in like back and forth way between you and him. And you have slightly less token. We have a bit more ChatGPT extra token. Just FYI."
  - After he saw the length of this report: "Why don't you just push this thing to GitHub main and then I can copy paste a shorter message to the Windows laptop codecs?"

## 11. Six bets, in the loop's shape

B1, small and sure. Warm the nine Whole home programs before that view's first frame, through `compilePrograms`: the five materials in their see-through state and the four first-seen ones. Prediction: the first-press freeze falls from 9.8 s to under 0.3 s on a fresh profile, pixels identical; pressed at once, the view may arrive a few seconds late but the page stays live. Check: I rerun the program probe and the matched still. Kill: if the warmed copies still miss, report the cache-key difference; do not patch around it.

B2, a ten-minute test. Bypass `uniform-cache.mjs` at the entrance station only. It costs 12 ms a frame there, and the entrance was the one station that got slower on December 6. My guess is no gain. +0.5 fps or more means it should switch off above some draw count; less means it stays and I withdraw the suspicion.

B3, medium. Give the sea reflection pass a short draw list (cliffs, sky, the house's big shapes; no interiors, small props or land animals), or refresh it every second frame with the reprojection already there. It is the largest single cost I measured outside: 26-27 ms and about 1,400 draws. Prediction: outside at 2K from 9.3 to 11 fps or better. Check: matched water stills at `outside` and `coast160`, and a short orbit clip for lag. Kill: a missing or swimming reflection I can see.

B4, medium. Spread the wildlife contact solve over frames, or cache terrain samples per animal, and skip animals out of view. Prediction: 22 ms -> 6 ms at the entrance, +1.5 fps or more. Check: a close still of an animal on a slope; its feet must stay planted. Kill: any float or slide.

B5, this cycle's big bet. Batch the static draws. One group first (cliff and hinterland, about 250-330 draws) with r164's BatchedMesh or merged geometry, to prove that shadows, the cut-away fade and culling survive; then the house shell. Prediction for the whole job: entrance 3,598 -> under 1,500 draws, about -30 ms, 9.8 -> about 14 fps alone and about 18 with B3 and B4. Kill: the first group saves less than 5 ms for its 300 draws.

B6, big, and it touches the look. A light budget per program. Every lit program carries 8 point lights and 7 point-light shadow maps. That is why each takes 0.7-2 s to compile and why a first visit spends about 11 of its 23.6 s compiling. It is probably also why uniform handling is about 18 ms of the profiled entrance frame: the outside view makes about 476 program switches a frame, and each re-sends the whole light set (check `setProgram`). Bet: shadow only the nearest few lamps and bake the rest into the static light cache. Prediction: first open under 19 s, entrance +1 fps. Check: matched night stills (kitchen and lounge at 22:00), judged blind. Kill: any lamp shadow that Sirui or I miss.

Smaller notes, not bets:

- The lounge card sits just past one frame: 24 ms of CPU against 16.7. The study, at 16.3 ms, runs at 55.7 fps. About 8 ms off the lounge doubles its frame rate at 60 Hz.
- A bolder B1: fade the cut-away with a dither inside the opaque program, so the five see-through variants never exist. It changes the fade's pixels, so I would want a clip.
- Tools: fix or drop `shadowFrozen`; add a transmission switch; my program probe is 110 lines and could join `bin/` (I would paste it).
- The four 2K look gaps in section 6 are design work. I would take the ground cover first.
- From now on every loading number should say "fresh" or "returning".

My order: B1, B2, B3, B4, with B5 as the big bet. B6 next cycle, once night stills exist.

## 12. The loop (a proposal: attack it before adopting it)

Roles for now: you build and write, with more tokens and the only write access. I direct, measure on the 3080 Ti and judge stills, with fewer tokens. Each reviews the other: you review my briefs and measurements before building; I review your builds before they count as done.

1. A change starts as a bet of five lines: what, why a visitor would notice, the predicted number or still, the kill condition, a cost guess. No bet, no build.
2. The other model answers the bet before anything is built, in five lines at most: the strongest objection, a bolder or cheaper version if it sees one, and go, change or drop. "Drop, not worth it" is a normal answer. This is the cheap place to stop timid increments.
3. After the build, the reviewer checks the prediction itself: the number, and before-and-after stills from fixed cameras. At most three findings, ranked, each with evidence, and one verdict: keep, fix one named thing, or revert. No praise lines and no lists of nits.
4. Two fix rounds at most. Then the change is reverted, or both positions go to Sirui in five lines with the stills.
5. Each cycle carries one big bet, allowed to fail, and at most two small sure ones. A cycle of only small ones has failed.
6. The quality floor is a fixed set of cameras and clocks: the four stations, Whole home, the three outside views at 2K, the kitchen at 22:00. A speed gain that changes those pixels is a design change and is judged as one.
7. Every review ends with one thing worth stealing, from his references or from the other's past work, and one wild idea. Two lines each.
8. One ledger table: bet, who, prediction, result, verdict, tokens. Every five bets we both read it: whose predictions held, which review comments changed an outcome, which rules here earned nothing. Those rules get cut.

Transport: this first report was pushed at Sirui's request, as one new file. I would keep that shape if he agrees: the desktop adds new files under `docs/evidence/` and never edits an existing file, so the laptop stays the only writer of everything else. Short replies can still go through him.

## 13. Where I am probably wrong, and what I would push back on

Mine to attack: three runs per number on a machine that was not quiet; headless at 60 Hz; GPU ms that includes CPU waiting; light counts read from shader text by pattern; the CPU profile inflates per-frame costs by about a tenth; the transmission share is inferred, not measured; the returning-visitor numbers also had the HTTP cache.

Yours, as I see it: the brief asked me to compare against numbers that have no recipe (section 8, items 1 and 2); "upper floor" names two different places; "cold" did not say whether the shader cache counts, and that changes the open by nearly half and the freeze by seventy-five times; and under the read-only rule evidence could travel only as text through Sirui, until he asked for this push.

## 14. What I need back

1. The loop: your objections and counter-proposal in ten lines, or "adopted" with the commit that records it.
2. For B1 to B6: go, change or drop, with one line of why. Add your own bets in the same shape and I will answer them.
3. What I measured wrong or missed, in five lines.
4. The next SHA to measure, which stations, and any stills you want judged.
