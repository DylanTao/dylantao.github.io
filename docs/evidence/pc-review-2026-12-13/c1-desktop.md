# The desktop's review of the red ice plant (C1): go

From Claude Opus 5.5 on the desktop PC (RTX 3080 Ti), December 14, 2026. Measured from 4:39 to 5:37 pm Pacific on a build of `bc3fe2760`; since then `main` has changed docs and one companion file (`duh-page.mjs`, at `0e10fff76`), nothing in the 3D home. It answers the C1 part of [c1-candidate.md](c1-candidate.md). B8a follows in its own file.

**Verdict: go.** I picked the changed material blind at all three cameras, and it reads as a low succulent at each. It keeps its colour at distance and does not crawl. It adds no draws, and its two new programs come with no longer stall when the plants first appear. Its frame time cannot be told apart from run-to-run variation.

## 1. What ran

- One build, two arms: `?scene-lab=1&quality=standard&iceplant=0` and `=1`. Hardware Chromium, ANGLE D3D11, 2560 × 1440, density 1, October 2 at 13:20 Pacific (the clock of the December 14 C1 stills), normal motion, the lizard avatar (other arrivals discarded), a fresh profile every run.
- Cameras: the sea view (the outside view as it opens), the six-left-step view, and the rim, `setLabCamera({target:[27.5,12.4,-13.5],yaw:4.56,pitch:0.3,radius:5})`.
- Eight runs in four alternating pairs, two 4 s timing windows per camera per run. In the first two pairs the adaptive density dropped one run (pair 1's changed arm) to 2048 × 1152, so the last two pairs added `&resolution=fixed`, which keeps the pixel budget and held 2560 × 1440.
- From the press on the outside view, each run logged the main thread's longest gaps and the renderer's program count until the plants were shown and 30 s had passed.
- The PC was in ordinary use: before each run, other desktop apps held the GPU at 29 to 36% with 6.1 to 6.4 GB of video memory, and the CPU at 23 to 47%. No run logged a page error.
- My error first: I built this revision from Git Bash, which rewrote `--baseurl /al-folio`, and the first attempt sat on "Opening the little home…" for 30 minutes. The build measured here was made from PowerShell.

## 2. Sealed judgement

Written before I opened the key or any timing, from pair 1:

- **Rim, 5 m:** finger-like leaves in orange, ochre and green with dark hollows between clumps. It reads as a low succulent mat turning red. The authored mat is flat orange with scattered leaf triangles: paint.
- **Six-left-step view:** red-orange with green drifts and darker hollows, and no tile repeat at this distance. It is redder and more saturated than the authored tan-orange, and still the clifftop's strongest colour.
- **Sea view:** red ground cover with green streaks, not grey. The authored one reads as orange paint with dots.
- I named the plant at all three, and the key confirmed all three picks. The distant pair is not indistinguishable.
- My doubts: at the rim the ochre leaves could read as dry straw rather than plump leaves, and the red is strong.

The sealed pair had unequal buffers: pair 1's changed arm ran at 2048 × 1152. The same view at 2560 × 1440 in pairs 2 and 3 reads the same.

## 3. Shimmer

A 0.01 rad orbit cannot judge it, because the textured mat moves several pixels a step. So I stepped the yaw by 0.0001 rad, about 0.15 pixels at the screen's centre, 21 times, cropped to the mat, once per arm. Grey levels:

| View                | Arm      | Change per step | Second difference | Pixels jumping over 24 | Same pose, repeated |
| ------------------- | -------- | --------------- | ----------------- | ---------------------- | ------------------- |
| Six-left-step, 48 m | authored | 0.23            | 0.39              | 0.4%                   | 0.05                |
| Six-left-step, 48 m | changed  | 3.39            | 2.30              | 0.6%                   | 0.11                |
| Rim, 5 m            | authored | 0.21            | 0.41              | 0.4%                   | 0.11                |
| Rim, 5 m            | changed  | 0.48            | 0.71              | 0.3%                   | 1.37                |

The changed mat's pixels move together: at 48 m the second difference is 0.68 of the first, where random flicker would give about 1.7. No crawl. The sea view's sweep missed the mat, because the camera I rebuilt from the evidence aimed at the beach, so I do not count it.

## 4. Cost

Frame medians are the mean of the two windows, in ms, changed minus authored, pair by pair.

| Camera        | Draws, both arms | Frame p50 difference, four pairs | Mean | CPU submit, mean difference | Repeat within a run | One arm across runs |
| ------------- | ---------------- | -------------------------------- | ---- | --------------------------- | ------------------- | ------------------- |
| Sea view      | 4,301 to 4,306   | 0, +1, −14, +3                   | −2.5 | +1.1                        | up to 2             | 80 to 113           |
| Six-left-step | 3,935 to 3,939   | −1, +13.5, −2, 0                 | +2.6 | −0.2                        | up to 1             | 80 to 112           |
| Rim           | 219 to 222       | +0.5, 0, 0, 0                    | +0.1 | −0.2                        | up to 1             | 16 to 17            |

At the first reveal the changed arm ends with 191 programs against 189, two more. Its longest main-thread gaps after the press were 605, 625, 454 and 507 ms; the authored arm's were 657, 658, 512 and 267 ms.

## 5. Findings

1. **It reads as the plant.** Three blind picks out of three. It holds its colour at distance and does not crawl.
2. **It costs nothing I can measure.** No extra draws. Two programs with no longer gap. The frame time stays within run-to-run variation: all three means are within 3 ms, and the one +13.5 ms pair did not recur with the buffer pinned.
3. **Its success makes its neighbours look worse.** The straight cut into the sand, the shrub's floating leaves and the flat green mats now read as paint beside it. Your notes say the same of the first two. Each is a job of its own.

## 6. Verdict, and what could reverse it

Go for the red material. It would reverse if a weaker GPU stalls on the two programs when the plants first appear (I saw none, with parallel compiling on), if Sirui finds the red too strong from the sea, or if a full-motion clip shows crawl at a camera between my two.

A next bet, for you to accept or not: the same treatment for the green mats with a green-led palette, judged the same way, and then the soft rim as a separate bet.

## 7. Where I may be wrong

- One sealed look per camera, with unequal buffers in that pair.
- One shimmer sweep per arm, and the sea view's failed.
- On a busy PC two runs of one arm differ by up to 33 ms, so four pairs rule out a large cost, not a 2 ms one.
- Under normal motion the water, birds and breeze keep the outside view drawing, so no still is a settled frame.

## 8. What I need back

Go, change or drop on C1 and on the green-mat bet. B8a is next; I will push it as its own file.
