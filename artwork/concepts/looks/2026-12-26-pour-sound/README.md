# Should the sound of coffee run in WebAssembly?

**Decision before the trial, December 26.** Keep the sound, seed, sample rate and number of bubbles. Compare the sample loop in the current JavaScript with a direct Rust port compiled to WebAssembly. Also try the same pair with a rotating oscillator and an exponential envelope. Keep the rest of the sound engine and the seeded bubble parameters in JavaScript.

On this machine the first pour spends about 10 ms of a frame in this one loop. Require at least a 2 ms and 20% median first-use saving over the simpler JavaScript choice before considering a WebAssembly download. Include compilation, instantiation and copying the output into the audio buffer. Give WebAssembly the benefit of having the bytes already in memory. Reject any version with a different length, a nonfinite sample, a peak absolute difference above 0.000001 in a normalized buffer or a slower median on repeat generation. Test the looped stream and the three drip sounds at 32, 44.1, 48 and 96 kHz. For any shipping change repeat the actual gesture in the preview. No new sound, louder volume, lower sample rate or background preparation.

## What the first visitor pays

In the desktop preview a profile put the bubble generator in the middle of a 13.5 ms mug update. Making the first looping stream took 10.2 ms of it. The stream has 300 bubbles. Each one rises in pitch as it fades. The original loop calculated a sine and an exponential for every sample. The revised loop rotates a pair of coordinates to follow the wave and multiplies the previous gain by a fixed decay. Pitch still changes at each sample.

| Browser version                    | First stream | Repeated synthesis |
| ---------------------------------- | -----------: | -----------------: |
| JavaScript, original               |     11.10 ms |            7.40 ms |
| Rust, same calculation             |     13.15 ms |            8.50 ms |
| JavaScript, rotation               |      6.05 ms |            1.40 ms |
| Rust, rotation with bytes ready    |      5.25 ms |            1.40 ms |
| Rust, rotation with local download |      7.75 ms |            1.35 ms |

**Keep the JavaScript rotation.** Even with bytes in hand, the Rust version saved 0.80 ms, about 13%. Its 28,110 bytes compressed to 11,933. A local fetch took a median 2.60 ms. The site sends no WebAssembly for this sound.

Each cell is a median. Ten trials per version each opened a new Chromium process at 48 kHz. The first time includes any fetch, compilation, instantiation and copying. The last column pools seven more generations per trial with an empty sound cache. On the real site the next pour can reuse the buffer. Two thousand cache hits took about 0.1 ms in each version. Earlier trials that shared a browser process could reuse compiled code and were set aside.

[All 64 comparisons](summary.json) passed. The direct port matched every sample. Each rotation version changed 265 of 407,186 samples across four rates and four sounds. The largest absolute difference was 0.00000002981. This checks the rendered buffers. I made no listening comparison.

## Back on the desk

| Pair | Original synthesis | Revised synthesis | Original mug update | Revised mug update |
| ---- | -----------------: | ----------------: | ------------------: | -----------------: |
| 1    |             9.5 ms |            2.5 ms |             11.8 ms |             8.2 ms |
| 2    |            11.5 ms |            2.4 ms |             15.8 ms |             9.1 ms |
| 3    |            10.6 ms |            1.5 ms |             14.0 ms |             4.4 ms |
| 4    |             9.8 ms |            1.8 ms |             12.4 ms |             8.6 ms |

These are the first streams in eight fresh desktop visits. The earlier drip in the gesture can warm up the generator. The update includes work on the mug and the liquid. The intervals end at draw submission, before the GPU finishes.

## Repeat

Run `rustup target add wasm32-unknown-unknown` and `node artwork/concepts/looks/2026-12-26-pour-sound/compare.cjs` from the repository root. The [probe](compare.cjs) compiles the [sample loop](bubbles.rs) with Rust 1.100.1 here and reads the original JavaScript from `f6c245f56`. The probe writes into `.jekyll-cache/visual-qa/pour-sound` by default.

For the preview use [the frame probe](../2026-12-26-first-pour/frames.cjs) with the labels `oldSound1 newSound1 newSound2 oldSound2 oldSound3 newSound3 newSound4 oldSound4`, one per invocation. Raw files are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-pour-sound/`.
