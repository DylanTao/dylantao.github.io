# Which frames drew the water?

December 30. Two separate browser calls can straddle a draw. The old sampler could count a frame in the scene total and miss it when adding up draw calls. Read the clock and frame index with the scene counters at each end, then use the completed draw records between those indices. Keep the actual animation timestamps for pacing. Fail if any frame is missing.

[One run](window.csv) on Windows Chromium, ANGLE D3D11, RTX 3080 Ti, 1280 × 800. The study submitted 243 frames. The outside view submitted 55, matching 31 water captures and 24 reuses. The shorter diagnostic without the reflection submitted 63. Each case has exactly one fewer pacing interval. The two outside rates are a lead for profiling. A single run with unequal durations cannot establish a speedup. Both views still ship with water reflections.

```powershell
$env:COASTAL_VIEWS_URL = "http://127.0.0.1:8080/"
$env:COASTAL_VIEWS_RUNS = "1"
$env:COASTAL_VIEWS_LIST = "study,outside"
$env:COASTAL_VIEWS_SECONDS = "4"
$env:COASTAL_VIEWS_WIDTH = "1280"
$env:COASTAL_VIEWS_HEIGHT = "800"
$env:COASTAL_VIEWS_TOGGLES = "noReflection"
node bin/measure_coastal_views.cjs "$env:TEMP/coastal-window.json"
node --test test/coastal-view-window.test.mjs
```

## With reflections still on

Repeat at the same size with LIST set to `outside`, SECONDS set to 7 and TOGGLES unset. [The second run](mirror.csv) split 118 frames over 7.16 s. Exactly 59 hit the 384 × 384 mirror viewport. The water counters recorded 59 captures and 59 reuses. Median GPU time was 42.21 ms on capture frames and 27.81 ms on reuse frames. Median submission times were 64.3 and 49.3 ms respectively. Do not add the two clocks together. Both times cover the whole frame, so the gap includes any work that varies in step with the water.

Leave the split empty for unstable sizes, missing or ambiguous counts or a single group. A late timer result stays with the frame that requested it.
