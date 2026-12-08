# The site's sounds made low, short and rare (December 7, 2026)

**What was being decided.** Sirui found the mug and the click on the vinyl annoying, and said of the music: "too many short ntoes and shrp trnaistion in ovlumnes" (November 20). Which sounds should the site make at all, and how should a record start and stop?

**The picture.** The homepage record's gain as it fades in (350 ms) and out (220 ms):

![The record's fade in and out](record-fade.webp)

**What was learned and chosen.** Five rules, written at the top of `assets/js/sound/gesture-foley.mjs`: the thing that starts music is silent; one gesture, one sound; contact sounds are felt more than heard (the mug's set-down is a felt-footed stoneware mug on wood, 184 Hz centroid, nothing above 2 kHz, 14 dB quieter); nothing starts or stops abruptly; every sound is rendered offline and measured. A hidden page, `/sound-lab/`, plays each sound old beside new.

Merged in `eb2f7a897`. Full-size originals and the curve's numbers: `C:/dev/site-takeover-worktrees/tools/out/site-sound/` (`fade_curve.json`, sheets for the pour, drip, latch and landings, before and after).
