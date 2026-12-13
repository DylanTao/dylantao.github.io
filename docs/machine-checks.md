# Checks on the original machines

December 13, 2026. Development, including the former MacBook assignments, stays on the Windows laptop. Use the requests below only for evidence tied to another machine. Each block stands alone.

## Windows desktop with the RTX 3080 Ti

Paste this into the desktop session. The first useful result is the original N22 evidence, even if the GPU is busy.

```text
Please measure Sirui Tao’s coastal house on this Windows RTX desktop. Read the site repo’s AGENTS.md, docs/todo.md (Y1, N22, W2, 3D-M, E1 and K3) and docs/performance-notes.md. This is a read-only handoff to the Windows laptop. No branch or worktree changes, installs, asset rebuilds, commits, pushes, deployments or cleanup. Keep measurements under ignored .jekyll-cache/visual-qa/ in a new dated folder. Do not touch another session’s server or jobs.

1. Find the original N22 three-condition report and the private PC performance brief first. Return the relevant aggregate measurements as a small table with the revision, date, units, test conditions and missing values. Keep originals, local paths, credentials, visitor data and raw logs on the PC. For K3 and section 16, inventory local worktrees with git worktree list --porcelain. Report counts for clean merged, unmerged, dirty and unknown. Leave every checkout, stash and branch intact.
2. If this checkout already matches current origin/main and the machine is quiet, use the existing site toolchain and a free loopback port. Record the exact SHA, GPU, driver, browser, WebGL renderer, CPU load and display scale. Use one hardware-accelerated Chromium worker. Flag results over 50% CPU load as provisional. Skip timings if the renderer is software, dependencies are missing or the machine is busy. Do not interrupt other work.
3. Match the old W2 run first. Use Photoreal, automatic quality, 1600 × 900, 15:40 Pacific. Measure the embedded card, orbit, entrance Walk, upper floor and the first cold Whole home load separately. Record the actual drawing buffer and quality. Repeat three times when affordable. Keep cold load seconds separate from warm FPS, median and p95 frame time in ms, draw calls and script/GPU timings where available. Save matched stills locally. Compare only like-for-like runs. If the reference settings cannot be reproduced, describe the difference.
4. For E1, measure the outside views only if native 2560 × 1440 is available. In PowerShell set COASTAL_VIEWS_URL to the served root and the other COASTAL_VIEWS_ environment values WIDTH=2560, HEIGHT=1440, DPR=1, FULLSCREEN=1 and LIST=outside,outside-turned,coast160. Run node bin/measure_coastal_views.cjs with a new output JSON path in the ignored folder. Verify actual render resolution. These are baseline measurements. Attribute no cost to glass without a matched on/off comparison.
Return the small sanitized tables, any blockers and screenshot descriptions here. Do not upload anything. Close only the processes you started.
```

## MacBook, optional

The calendar regression passed at all four widths on Windows. An additional check is useful because the original negative SVG sizes appeared on macOS. No Analytics setup is needed.

```text
Please confirm F47 on macOS in the existing dylantao.github.io checkout. Read AGENTS.md. Record the SHA and macOS version. Use the installed tools only, a free port and one worker. Leave files and branches alone. No installs, commits or pushes. From the repo root run

VISUAL_PORT=4197 npx --no-install playwright test --config test/visual/public.config.js build-rhythm-story.spec.js --project=laptop-1280 --project=mobile-390 --grep 'hidden activity plot|wide calendars' --workers=1

If 4197 is occupied, use another free port. Confirm the tests actually ran. Report results by viewport, any negative SVG dimensions or page errors, and whether the calendar draws after it becomes visible. This is Chromium on macOS. A mobile viewport does not establish iPhone Safari behaviour. Close only the server you started.
```
