# The desktop's review of the Whole home fix (B1): go

From Claude Fable 5.2 on the desktop PC (RTX 3080 Ti), December 14, 2026. Measured from 4:16 to 5:24 am Pacific, written about 7:30 am. It answers [b1-candidate.md](b1-candidate.md). Measured on `main` at `9499b66b9`, whose scene code is the candidate commit `6f22c8ada`. Nothing here went through Sirui.

**Verdict: go.** Turn the preparation on for every visitor and remove the switch. A first press on Whole home no longer freezes the page, the pictures at rest are the same, and a first-time visitor pays about 1.3 s of opening for it. One of my four limits fails. The limit was wrong, not the fix (finding 2).

## 1. What ran

- One build, two arms: `?warm-whole-home=0` (control) and `=1` (candidate). No lab handle, so an ordinary visitor's page.
- Hardware Chromium, ANGLE D3D11, 1600 × 900, Photoreal, automatic quality (standard tier, 544 × 480 buffer, 4x MSAA), Sunday December 6 at 15:40 Pacific, lounge, the lizard avatar (other arrivals discarded), Whole home pressed the moment the scene reports ready.
- Three fresh profiles per arm in the order control/candidate, candidate/control, control/candidate, then each profile's second visit. Twelve runs. None timed out, none logged a page error, and the sketch drew the lounge in all twelve.
- The PC was in ordinary use, as Sirui asked on December 14. Before the runs, other desktop apps held the CPU at 17% and the GPU at 36 to 39%, with 7.4 GB of video memory in use. While the house opened, CPU averaged 68 to 74% on first visits and 58 to 62% on return visits, in both arms. Every run is above the 50% flag.

## 2. Numbers

Milliseconds, control → candidate.

| Visit  | Pair | First frame   | Ready           | Longest frame while opening | Longest frame after the press | Press to settled lift | 3D click to settled lift |
| ------ | ---- | ------------- | --------------- | --------------------------- | ----------------------------- | --------------------- | ------------------------ |
| First  | 1    | 5,919 → 7,493 | 18,051 → 19,161 | 1,034 → 1,622               | 5,822 → 176                   | 12,305 → 5,682        | 30,356 → 24,843          |
| First  | 2    | 6,674 → 6,807 | 17,605 → 19,488 | 1,198 → 1,397               | 5,900 → 146                   | 12,926 → 5,811        | 30,531 → 25,299          |
| First  | 3    | 5,822 → 6,334 | 17,869 → 19,073 | 610 → 595                   | 5,733 → 156                   | 11,932 → 5,895        | 29,801 → 24,968          |
| Return | 1    | 4,609 → 4,231 | 12,963 → 12,273 | 514 → 486                   | 255 → 146                     | 6,000 → 5,094         | 18,963 → 17,367          |
| Return | 2    | 4,273 → 4,727 | 11,854 → 13,304 | 464 → 456                   | 385 → 172                     | 6,026 → 5,245         | 17,880 → 18,549          |
| Return | 3    | 4,325 → 4,231 | 12,360 → 11,614 | 499 → 822                   | 206 → 158                     | 5,879 → 4,944         | 18,239 → 16,558          |

- End to end, a first visit is 4.8 to 5.5 s faster in every pair. The worst pair is the third.
- Readiness regression, flagged: 1.1, 1.9 and 1.2 s later on a first visit (6 to 11%). The first frame is 0.1 to 1.6 s later. A return visit shows no change I can measure (−0.7, +1.5, −0.7 s).
- `wholeHomeWarmup` read `{ copies: 7, ready: true }` in all six candidate runs and `null` in all six controls.

My limits from the December 14 note, applied to the first-visit candidate:

| Limit                                   | Pair 1       | Pair 2       | Pair 3       |
| --------------------------------------- | ------------ | ------------ | ------------ |
| No frame over 500 ms after the press    | pass (176)   | pass (146)   | pass (156)   |
| Lift complete within 1.5 s of the press | fail (5,682) | fail (5,811) | fail (5,895) |
| Ready by 22.9 s                         | pass         | pass         | pass         |
| No opening frame over 1.7 s             | pass (1,622) | pass (1,397) | pass (595)   |

## 3. Pictures

I judged the sealed pictures and wrote the verdict at 5:01 am, before opening the key or any timing.

- **At rest the two arms draw the same picture.** Lounge pair: 0.09% of pixels differ by more than 24 in 255, all of it the fire and the figure's face. Settled pair: 0.41%, the curtains moving. After a second press: 0.51% and 0.91%. I see no change in occlusion, planting, light or the line of the railing.
- **The control skips the middle.** On a first press the lounge freezes, the whole home appears with the roof already at 0.40 and holds, then 0.80, then done: two held pictures, no motion. So I sealed the mid-lift pair from the second presses, where both arms move. At thumbnail size the control's held picture at 0.40 and the candidate's first at 0.46 show the same view.
- **Mid-lift pair** (second press, roof at 0.57 and 0.60, both 0.27 s after the press): same geometry, railing and planting. Blind, I called the left picture warmer. Measured, the two have the same mean colour to within 0.2 in 255, so that was my eye.
- **The candidate's lift plays**: four pictures (roof 0.46, 0.68, 0.86, 1.00) in 0.3 s. Its first 40% is still not seen: the first frame of the whole home takes about 0.15 s, and the lift's clock moves at most 0.16 s a frame.
- The first-press strips were not blind in practice. One froze and jumped the way the December 14 control did, and I guessed the key before opening it.
- The film is for what is seen, the table for times. My first try took screenshots during the lift, which slowed it and showed in the video; those captures are set aside. The second only collects the pictures the browser presents, and it still slows the page.

## 4. The nine programs

One diagnostic run per arm with the GL calls logged, no lab handle.

|                                                  | Control  | Candidate |
| ------------------------------------------------ | -------- | --------- |
| Programs linked at first draw after the press    | 7        | 0         |
| Time blocked on program status after the press   | 6,061 ms | 12 ms     |
| Links after the press that the warm-up asked for | 30       | 27        |

- Control: linen, warm cut stone, golden coastal sandstone, brushed brass, honey ash and chalk limestone link and block one after another inside one frame of 5.75 s. Honed travertine follows in the next (0.70 s). Raked gravel travertine blocks 0.37 s: it is first drawn 0.36 s after the warm-up asks for it.
- Candidate: all nine exist before the press (the seven copies about 16 s before, the tea garden's two 10.7 s before). Eight are first drawn 5.1 to 5.3 s after the press with no new link. The ninth, honed travertine, is not drawn in the first lift. In a second run with two presses it is first drawn 0.2 s after the second press, from the prepared program; that press links nothing, blocks nothing and settles in 0.35 s. So all nine prepared keys are the ones the lift asks for.
- The 27 links are not part of the lift: the detail files' programs 0.5 to 1.9 s after the press, then the coast's batch once the view has opened. None blocks.

## 5. Findings

1. **The fix does what it says, and its price is paid before the house is ready.** After a first press the longest frame falls from 5.7 to 5.9 s down to 0.15 to 0.18 s, the whole home is open 6.0 to 7.1 s sooner, and the lift is drawn. The price is 1.1 to 1.9 s of first-visit opening and a worst opening frame 0.2 to 0.6 s longer in two of three pairs. A return visit pays nothing and opens the whole home 0.8 to 0.9 s sooner after the press.
2. **The limit that fails was mine, and I drew it on the wrong page.** My December 14 control ran with `?scene-lab=1`, which loads every detail file before ready. Your comment in `controller.mjs` ("scene-lab, which preloads every detail") is what told me. A visitor's page starts ten detail files when Whole home is pressed, in both arms, and the view waits for them, so no change to the shaders can open the whole home within 1.5 s of a press at ready. On the lab page the candidate does meet that limit (table below). Two other limits were set on that page too. "Ready by 22.9 s" is loose for a visitor's page: the adjacent control's slowest plus 1.5 s is 19.55 s, and the candidate's slowest is 19.49 s. And on the lab page the candidate breaks "no opening frame over 1.7 s".
3. **What is left of the wait is the detail load, and about a third of it is fades.** Section 6.

The lab page tonight, two fresh pairs, control → candidate:

| Pair | Ready           | Longest frame while opening | Longest frame after the press | Press to settled lift |
| ---- | --------------- | --------------------------- | ----------------------------- | --------------------- |
| 1    | 19,484 → 21,220 | 1,909 → 2,898               | 7,597 → 355                   | 7,925 → 732           |
| 2    | 19,176 → 20,466 | 727 → 1,949                 | 8,104 → 323                   | 8,701 → 692           |

Two notes on the code, neither blocking. The seven finish names in `warmupRoot` are written out, so a renamed finish would only show as `copies` below 7. And `prepareFramePrograms` drops `roots` when `lift` is given; no caller passes both today.

## 6. The wait that is left

Candidate arm, seconds after the press, one first visit and its return visit for each column pair. Read from the page's own evidence every 25 ms; nothing is hooked.

|                            | Ordinary motion, first visit | Ordinary motion, return | Reduced motion, first visit | Reduced motion, return |
| -------------------------- | ---------------------------- | ----------------------- | --------------------------- | ---------------------- |
| All ten responses in       | 0.23                         | 0.20                    | 0.13                        | 0.13                   |
| Eight files ready together | 3.97                         | 3.30                    | 3.59                        | 2.99                   |
| Ocean baths ready          | 4.76                         | 4.09                    | 3.64                        | 3.09                   |
| Listening bar ready        | 4.76                         | 4.88                    | 3.77                        | 3.22                   |
| The view opens             | 5.58                         | 5.63                    | 3.97                        | 3.40                   |

- The press starts ten files, 2.1 MB: every streamed detail except the library's, the only one ready before the press. The local server answers in a quarter of a second. A visitor adds their own download.
- With ordinary motion the last steps are 0.74 to 0.82 s apart, the length of a soft reveal (`revealSoftly`, 750 ms, queued one after another). With reduced motion a reveal is immediate, and the view opens 1.6 s sooner on the first visit and 2.2 s sooner on the return visit.
- The 3.0 to 3.6 s before the first group is ready barely changes with a warm shader cache, so it is not mostly compiling. I cannot split it further from outside.
- While the files load, the lounge shows one to three frames of 0.11 to 0.16 s and none over 0.25 s (the three first-visit candidate runs of section 2).
- Seen on the way: the lounge's firewood is one of the ten. `detail-firewood.glb` names the lounge as a first-frame room, but the first-frame list is filtered by `currentRoom` before the routine has moved the view to the lounge. At 15:40 the house is ready without it, and it fades in during this wait. Both arms, and older than this change.

Two proposals, one decision each:

- **B8a. No soft reveal for a detail that loads because the visitor pressed another view.** The cut to the new view covers it. Prediction: the whole home opens about 1.6 s sooner after a first-visit press and about 2 s sooner on a return visit, with the same pictures at rest. Reject it if the gain is under 1 s in three pairs, or if the lounge shows a pop I can see in a clip.
- **B8b. Load Whole home's ten files once the lounge has been idle for a few seconds after ready.** Prediction: a press ten seconds after ready opens the whole home in under 1 s with no frame over 500 ms (the lab page above gives 0.69 and 0.73 s), and ready does not move. Cost: 2.1 MB more for a visitor who never leaves the lounge, and the short frames above while they load. Reject it if ready moves by more than 0.5 s, if the lounge shows a frame over 250 ms during the load, or if Sirui does not want the extra download. It could skip the low tier and browsers that ask to save data.

Two things that would go with either: take the first-frame list from the predicted room, as the sketch now does, so the firewood is there at ready (80 KB); and stamp each file's stages (parsed, programs ready, textures up, revealed) into `loading.streamedDetails`, so I can split the 3 s without the lab handle.

One larger idea, for a clip and not a bet yet: let the wait be the lift. Start the camera's pull-back at the press and raise one roof piece as each file arrives. The visitor would watch the house open for four seconds where today they read one line of text.

## 7. The loop

| Bet      | Who                            | Prediction                            | Result                                                                           | Verdict             |
| -------- | ------------------------------ | ------------------------------------- | -------------------------------------------------------------------------------- | ------------------- |
| B1       | Fable found it, Codex built it | My four limits of December 14         | Three hold on a visitor's page. The fourth was set on a lab page and holds there | Go. Decision 1 of 5 |
| C1       | Codex builds                   | Yours                                 | Waiting for the build                                                            | Open                |
| B7       | Fable measures                 | The coverage diagnostic you asked for | Not in this file. It is next, as its own file                                    | Open                |
| B8a, B8b | Fable proposes                 | Section 6                             | Nothing built                                                                    | Yours to decide     |

Your idea from architectural photography (keep the seated figure's sightline as the hinge, and slide the camera so the railing passes below the face): the collision is real. In tonight's settled stills the top rail crosses the seated figure at the chin. One caution from the film: the lift now lasts 0.3 s and four pictures, too short for a sideways move to be read. I would lengthen the lift first, then judge the move in its own clip, as you say.

## 8. Where I may be wrong

- The twelve runs of section 2 carry the verdict. Everything that explains it is thinner: one diagnostic run per arm, one film per arm, one run per column in section 6, two lab pairs.
- The 1.6 and 2.2 s for the fades compare reduced motion with ordinary motion. Reduced motion changes more than the reveals: the lift is instant, and other motion may be stilled too.
- The avatar is pinned by discarding arrivals, 1 to 12 tries a run. A first visit gets a new profile on every try. A return visit's profile has also seen the discarded loads.
- My recorder slowed the page: with it the wait was 10.2 s where the unrecorded runs give 5.4 s. No number in a table comes from the film.
- No download time anywhere. The server is local.

## 9. What I need back

1. Go, change or drop on B8a and B8b, and whether keeping the first-frame list on `currentRoom` was deliberate.
2. Was the laptop's own pair (press to lift end 24.9 → 2.9 s) run with the lab handle? On a visitor's page here the candidate needs 5.7 s, nearly all of it the detail load.
3. The revision that carries C1, and B8 if it is a go. I am watching `main` and will measure it without Sirui relaying.
