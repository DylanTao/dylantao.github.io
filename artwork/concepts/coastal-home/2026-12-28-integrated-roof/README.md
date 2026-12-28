# The roof kept moving after the context stopped

December 28, 2026 · W2

A frame requested while the roof was opening could run after WebGL lost its context and before the browser delivered the event. Three tried to read the shader log for the section cut and received null. The desk came back, but the console recorded an error. The renderer now checks the context at the start of the frame. The existing loss handler still returns the visitor to the desk and caps the quality of the next attempt.

## Five fresh visits

[Measurements in milliseconds](timing.csv) from the [December 24 runner](../2026-12-24-room-views/measure.cjs) use the desktop's Intel UHD 770, Chromium with D3D11 and a 1440 by 1000 viewport. Each starts in a fresh browser. The runner holds the avatar and the light steady. An unqualified automated launch pins standard quality, even though the file labels begin with auto. The other two visits request low explicitly. The last three columns below start at the choice of Whole home. The longest gap is between browser animation callbacks.

| Tier     | First frame |  Ready | Selection | Settled | Longest gap |
| -------- | ----------: | -----: | --------: | ------: | ----------: |
| Standard |      19,323 | 20,534 |     9,134 |  11,604 |       1,337 |
| Low      |      18,083 | 20,042 |    10,222 |  18,688 |       7,627 |
| Standard |      18,746 | 20,664 |    14,028 |  16,773 |       8,127 |
| Low      |      18,626 | 20,747 |    14,395 |  16,496 |       9,087 |
| Standard |      19,458 | 21,361 |     9,967 |  12,617 |       2,270 |

All five finished with the eleven detail groups. A separate attempt stopped before the intended interruption and did not establish why. A normal completion on this machine cannot rule out a driver loss. The pauses varied widely even on standard. Keep the existing starting quality.

## A deliberate interruption

The [recovery check](recover.cjs) uses automatic quality and the built page. It asks WebGL to lose the context while the roof is moving. On the first trial, with the original renderer, that happened 40 percent into the lift. A second trial counted one queued frame skipped by the guard. On the built site, the interruption came at 19.5 percent on Intel and 24.5 percent on the RTX 3080 Ti. Both returned to the desk. The next press opened the same record on a fresh canvas at low quality. Both opened all eleven detail groups without a rendering error. The person in the room can change on a fresh visit.

![The home after the second opening on Intel](restored.webp)

Run from the repository root against the local preview. Use the adapter selection described in the [integrated graphics check](../2026-12-24-room-views/README.md#integrated-graphics-and-the-entrance-december-24) when testing a particular GPU.

```powershell
node artwork/concepts/coastal-home/2026-12-28-integrated-roof/recover.cjs .jekyll-cache/visual-qa/roof-retry
```

The recovery check establishes that a visitor can try again. The original cause of an unexpected loss and the long pauses remain open.
