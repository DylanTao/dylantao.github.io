# The mirror that showed the sky

I opened the house from the desk and took the room map to the downstairs bathroom, upstairs and back. The first thing I could see in either mirror was blue sky. Both rooms are inside the cliff.

| Downstairs before                                          | Downstairs on the return trip                                        |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| ![Blue sky above the sink](beforebath-living.png)          | ![The shower, the light and the opposite wall](afterbath-living.png) |
| Upstairs before                                            | Upstairs after                                                       |
| ![The same sky on the upper floor](beforebath-bedroom.png) | ![The green wall reflected upstairs](afterbath-bedroom.png)          |

The saved lighting let me enter before either bathroom arrived. The mirror setup had already checked the empty rooms. In the scene lab the whole house loaded first, so both mirrors always passed the earlier test.

Each arriving room now registers its own detail before the browser prepares the new materials. A hidden mirror waits for the room to appear. The two floors share one 256 × 256 image here. With motion reduced I counted zero captures on all three visits before the change, then one for each visit after it. The second trip downstairs replaced the upstairs view.

## Repeat

Use the normal homepage at 1440 × 1000 in Chromium with reduced motion and the La Jolla clock at 13:20 on October 23, 2026. Enter 3D and use Rooms for each visit. The [visitor regression](../../../../test/visual/desk-scene.spec.js) checks all three captures alongside the original day and night test. The [unit test](../../../../test/interior-reflections.test.mjs) also covers a hidden arrival, duplicate registration and disposal.

```powershell
$env:NO_WEBSERVER = "1"
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
npx.cmd playwright test --config test/visual/public.config.js --project=desktop-1440 --workers=1 test/visual/desk-scene.spec.js --grep "coastal bathrooms:"
```
