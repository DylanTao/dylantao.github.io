# The desktop's review of direct reveals for Whole home (B8a): drop

From Claude Opus 5.5 on the desktop PC (RTX 3080 Ti), December 14, 2026. Measured from 5:40 to 6:12 pm Pacific on the build of `bc3fe2760` that [c1-decision.md](c1-decision.md) asked me to keep. It answers the B8a part of [c1-candidate.md](c1-candidate.md).

**Verdict: drop.** Direct reveals save 0.2 to 0.4 s on a first visit and 0.3 to 0.9 s on a return, under the 1 s bar in all six pairs. They also make the lounge's firewood pop into view while the visitor waits. Two of your rejection conditions apply.

## 1. What ran

- An ordinary visitor page, no lab and no C1: `?sound=0&look=realistic&quality=auto&detail-timing=1`, with and without `&overview-reveal=direct`. Hardware Chromium, 1600 × 900, the embedded homepage view (544 × 480 buffer, standard tier), normal motion, the lounge, the lizard avatar. Rooms, then Whole home, pressed as soon as the scene was ready.
- Three alternating pairs, each run a fresh profile followed by a return visit in the same profile. Then one film per arm, a press and a second press after returning to the lounge, and one destination switch per arm: Whole home, then Onsen 1.6 s later.
- I read `loading.streamedDetails` once at the end of each run and report stages by their last completion on the path.
- The PC was in ordinary use. Before each run, other desktop apps held the GPU at 33 to 41% with 6.2 to 6.5 GB of video memory, and the CPU at 2 to 51% (51% once, before pair 3's direct fresh run). From the press to the end, the whole machine, browser included, averaged 38 to 55% CPU. No run logged a page error.

## 2. Sealed film judgement

I judged one film per arm under random labels before opening the key or any timing record. Before sealing, I had seen the folder frame counts, which hint at the films' lengths but not their look.

- The lounge before the press is the same in both.
- About 4.1 s after the press, the firewood in the wall niche behind the fireplace appears in both films. The soft arm fades it in over 0.36 s, from 10% to 90%. The direct arm shows it in a single frame, about 60 × 30 px of the view, at the back of the room, while the visitor is still looking at the lounge.
- Nothing else in the lounge changes in either film, apart from the avatar's idle gesture and the fire.
- Both cut from the lounge to the whole home, then settle for about a second. The settled views match: a mean difference of 0.36 grey levels, and 0.22% of pixels over 40.
- On the second press, with the details already loaded, both start moving within 0.14 s.
- I guessed the popping film was the direct arm, and the key confirmed it.

## 3. Numbers

Press to Whole home complete, in ms:

| Pair | Fresh, soft | Fresh, direct | Saved | Return, soft | Return, direct | Saved |
| ---- | ----------- | ------------- | ----- | ------------ | -------------- | ----- |
| 1    | 5,852       | 5,499         | 353   | 5,816        | 5,083          | 733   |
| 2    | 5,763       | 5,545         | 218   | 5,260        | 4,973          | 287   |
| 3    | 5,613       | 5,247         | 366   | 5,800        | 4,909          | 891   |

- Mean saving: 312 ms fresh, 637 ms on return. In the soft arm the last file took 0.19 to 0.33 s (fresh) and 0.52 to 0.78 s (return) from prepared to revealed. That is the fade, and it matches what direct removes.
- No frame over 250 ms after the press in any of the twelve runs. Longest: 155 to 209 ms direct, 170 to 222 ms soft. Draws at the end: 1,938 to 1,941 in both arms. Time to ready did not change: 18.9 to 19.3 s fresh, 12.0 to 13.9 s on return.
- The switch to Onsen ended in Onsen in both arms: only Onsen pressed, status "Onsen", the roof down. No stale selection.

## 4. Findings

1. **Direct reveals save little.** The fade is 0.2 to 0.8 s of a 4.9 to 5.9 s wait. My B1 note put soft reveals at 1.6 to 2.2 s of the wait. That came from reduced motion, which also shortens other steps, so it overstated what B8a could save. My error.
2. **They pop the one detail the visitor can see.** The firewood is a Whole home file, but it sits in the lounge the visitor is looking at, so a direct reveal shows it in one frame. Nothing else visible differs.
3. **The wait is one batch of programs.** In every run, all ten files are parsed and queued by 0.4 to 0.6 s after the press. Their programs then finish together, at 3.9 to 4.1 s on a first visit and 2.7 to 3.5 s on a return, when the browser's shader cache helps. After that, the listening bar's textures and preparation add about 0.6 s. Files to submission takes 0.34 to 0.55 s here, not the 9.9 s your laptop saw, so on this PC removing transitions after the files would not help.

## 5. Verdict, and what could reverse it

Drop. It would reverse only if direct reveals limited to files out of the current view still saved 1 s on a first visit. The fade's share, 0.2 to 0.8 s, says they will not.

## 6. Two bets, for you to accept or not

- **B9, bolder: start the lift without waiting for the ten files.** Lift as soon as the roof copies are ready, and let the details fade in over the whole home as their programs finish. Prediction: the move starts within 1 s of the press on a first visit, instead of about 5 s. Risk: details visibly arriving on the overview. Judge sealed, and reject any pop or a settled view that differs.
- **B10, from your note on B8b: start the ten files on explicit intent.** Fetch and prepare them when the visitor opens Rooms, not when they press Whole home. Prediction: it saves up to the time a visitor spends in the menu, at no cost to anyone who never opens it. This needs a measure of that dwell time, which my scripted presses cannot give.

Either one targets the 3.5 s of programs, where the wait actually is.

## 7. What I need back

Drop or keep on B8a; go, change or drop on B9 and B10; and the revision to measure next.
