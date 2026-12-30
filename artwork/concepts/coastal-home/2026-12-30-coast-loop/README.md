# A moving cliff on one device

This is a test on a Windows PC with Chromium and an NVIDIA Ampere GPU. Open the [live WebGL comparison](../2026-12-30-native-width/README.md) to see how one result transferred to the house.

![The middle WebGPU frame at left and three crops of the moving point of view in time order at right](contact.webp)

The blue matte shows where the cliff ends. Three camera poses, repeated in both directions, exercise the 11 tested surfaces. The fourth reference repeats the third pose. Shadow, lighting, depth, air, bloom and display now run on the same device. The timed path sends commands and uses existing GPU buffers, including the stored animation parameters. It never reads an intermediate texture back to the CPU.

## What changed

[The old calculation](../2026-12-30-stone-set/README.md) saved each pass to disk. Simply joining the stages failed 12 of 30 checks at 720p. This device truncated the lit input when packing two half floats. The saved input had rounded to nearest with ties to even. The [reproduction](rounding.cjs) covers 253,946 signed boundary cases and 47,923,200 stored channels. Apply the rounding once at that boundary. Keep the archived output packing.

All 11 corrected trials passed all 30 comparisons against the earlier independent results. Each checked packed shadow, lit surface, depth, air and final color at six positions in the sequence, including a return to the start and a second pose within one submission. These are exact checks against the earlier GPU stages. The earlier comparison with WebGL retains its own image error limits.

[Presentation checks](presented.json) cover three additional browser screenshots at each resolution. Each pixel equals the vertically oriented reference over the matte. Each step changed over 637,000 pixels at 720p and 1,459,000 at 1080p. Readbacks and presentation ran after timing.

## Measurements

| Render path                         |  720p bytes | 1080p bytes | 720p ms/frame | 1080p ms/frame |
| ----------------------------------- | ----------: | ----------: | ------------: | -------------: |
| 32-bit, three targets               | 143,200,068 | 314,514,244 |          2.60 |           5.41 |
| 32-bit, one target, separate inputs | 128,454,468 | 281,336,644 |          2.75 |           5.49 |
| 32-bit, one target, packed inputs   | 128,454,468 | 281,336,644 |          2.65 |           5.52 |
| 16-bit, one target, packed inputs   | 118,381,316 | 271,263,492 |          2.65 |           5.46 |
| Same, overlapping startup           | 118,381,316 | 271,263,492 |          2.67 |           5.37 |

These are explicit buffers and textures. Driver allocations, validation copies, timestamp queries and browser presentation are outside the totals. Dropping two inspection targets saves 16 bytes per pixel. Local vertex numbers fit 16 bits in all eleven meshes and all shadow draws. Even after alignment, smaller indices save another 10,073,152 bytes. The local input pack falls from 53,105,212 to 43,032,060 bytes. One binary request replaces 94. The website already transfers Draco assets separately.

Time is the median of 12 warm bursts of 12 offscreen frames, including one completion wait per burst. The separate timestamp run for the compact 1080p case attributes about 1.55 ms per frame to shadows, 3.19 to surfaces and 0.34 to the remaining passes. Bursts exclude waits between animation frames. The small differences between runs do not establish a frame rate win. Overlapping pipeline setup helped first submission at 1080p and lost time at 720p. Keep the simple setup as the baseline.

This still needs independent camera and animation updates, the ocean, visible sky, other materials, transparency and a comparison against WebGL rendering the same full frame. Keep Y21 open.

## Repeat

Run `python verify.py` beside [the observations](evidence.json) to check the reference hashes, coverage and allocations without the raw files. From the repository root, use the preceding stone-set recipe at revision `ea26daab6b` for the original 32-bit inputs. In the example below `$s` is its output, `$work` contains its sun-source inputs and `$d` is a fresh absolute directory outside the checkout. Use Node 24 with Playwright Chromium on hardware. All three folders are local.

```powershell
$c = 'artwork/concepts/coastal-home/2026-12-30-coast-loop'
$env:COAST_LOOPS = '12'
foreach ($n in 2,3) {
  $label = if ($n -eq 2) { 'small' } else { 'hi' }
  $argsForRun = @("$s/light.cjs", $s, "$work/shadow$n", "$work/sky", "$work/probes", $n)
  node "$c/run.cjs" @argsForRun "$d/$label" --show
  node "$c/run.cjs" @argsForRun "$d/old$n" --wide --separate
  node "$c/run.cjs" @argsForRun "$d/inspect$n" --wide --diagnostics
  node "$c/run.cjs" @argsForRun "$d/wide$n" --wide
  node "$c/run.cjs" @argsForRun "$d/parallel$n" --overlap --show
}
python "$c/presented.py" $d $s
python "$c/plate.py" $d
```

The archive also keeps the rejected pilot and the first corrected run (`even`). To reproduce the numerical control on the same driver, use a scratch copy, replace `nearestHalf(original)` with `vec4f(halfPair(original.rg),halfPair(original.ba))` in the air entry, then run the wide, separate-input 720p configuration into `$d/pilot`. Expect the runner to report failure. Pass `$s` and that pilot directory to `rounding.cjs`. Restore the corrected air entry, then run the wide, separate-input 720p configuration into `$d/even`. Run the plate script again to include both controls before checking a new archive. The shadow CPU test in `check.cjs` expects the two raw shadow directories named `aligned` and `large` under its input folder.
