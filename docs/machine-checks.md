# Checks on the original machines

December 14, 2026. Development, including the former MacBook assignments, stays on the Windows laptop. Use the requests below only for evidence tied to another machine. Each block stands alone.

## Windows desktop with the RTX 3080 Ti

The [December 13 desktop report](evidence/pc-review-2026-12-13/README.md) includes the recovered N22 table, K3 inventory, W2 stations and E1 exterior baselines. The original diary images were also located. Keep the historical crops until a matched replacement has been reviewed.

Fable watches `main`. The [Whole home control](evidence/pc-review-2026-12-13/control-b1-and-c1.md) is complete. Use the [B1 candidate and test instructions](evidence/pc-review-2026-12-13/b1-candidate.md) for the paired run under ordinary recorded load. Report results in one new file under `docs/evidence/` on `main`. Leave shared files to the laptop.

## MacBook, optional

The calendar regression passed at all four widths on Windows. An additional check is useful because the original negative SVG sizes appeared on macOS. No Analytics setup is needed.

```text
Please confirm F47 on macOS in the existing dylantao.github.io checkout. Read AGENTS.md. Record the SHA and macOS version. Use the installed tools only, a free port and one worker. Leave files and branches alone. No installs, commits or pushes. From the repo root run

VISUAL_PORT=4197 npx --no-install playwright test --config test/visual/public.config.js build-rhythm-story.spec.js --project=laptop-1280 --project=mobile-390 --grep 'hidden activity plot|wide calendars' --workers=1

If 4197 is occupied, use another free port. Confirm the tests actually ran. Report results by viewport, any negative SVG dimensions or page errors, and whether the calendar draws after it becomes visible. This is Chromium on macOS. A mobile viewport does not establish iPhone Safari behaviour. Close only the server you started.
```
