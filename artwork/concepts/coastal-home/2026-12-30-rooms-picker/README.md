# Six requests after Escape

![Rooms reopened before the fix and after closing with Escape, an outside press and the summary.](rooms.webp)

Open Rooms in the 3D house. Open Drawn as. Leave before its first preview arrives. When that image finished decoding, the picker thought it was still visible. The old visit requested all seven pictures by the time Rooms reopened. [Three visits after the change](visits.json) requested only the first until the visitor came back.

Keep the choice expanded when the visitor returns. A change from another control while Rooms is closed should update the name. Only the most recent picture needs to load on reopening. A decode can complete before the browser delivers the details toggle. The last check for a closed parent happens immediately before requesting any other pictures.

## Repeat

Run from the repository root against a local preview on port 8080 with Node 24 and hardware Chromium. Pass the absolute path to an unused output directory as the first argument to `measure.cjs`. Name it `old` on the parent commit. On this revision use `new-escape`, `new-outside` and `new-summary` with second arguments `escape`, `outside` and `summary` respectively, followed by `--candidate`. Keep all four in the same external scratch folder. Pass that folder to `plate.py` with Pillow installed. Omit the argument to verify the archived logs. `node --test test/style-preview.test.mjs` includes the case where decoding finishes between the close and the toggle event.
