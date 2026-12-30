# At the upper landing after dark

At 8:45 pm the visitor who watched the sea on the way up could arrive facing a wall. Keep the bearing they chose. On the lift pad, looking straight at that wall now gives “Booth to your right”. The existing “Terrace to your left” stays on the speaker side. Turning toward the opening releases the cue. Both directions allow five degrees of slack on the way out.

[The walk](landing.webp) shows the two cues and the turns that clear them. At 1024 × 640, the public Rooms menu, V and the movement keys took us from the booth to the landing and back at night. The Walk button repeated the route at 4:15 pm. Both visits stopped at six views and finished with no page or console errors. Neither used the scene lab.

## The window above the booth

[Same eye, three finishes](window.webp). Left to right, the original clear material, pane hidden, and the neighboring picture window’s softer finish. Hiding the pane removed the two discs. Keeping the glass and moving roughness from 0.035 to 0.17 lowered the peaks from 194 to 90 and 115 to 73. The light across the water still reaches 255. The wind guard keeps its original finish. This reuses a material already in the room and adds no geometry.

[Measurements](lamp.csv) are weighted screen values on an 8-bit scale, not radiometry. Sample each 44 × 42 rectangle centered at the recorded coordinates using 0.2126 R + 0.7152 G + 0.0722 B. The restored control returned both peaks exactly. All four captures used the same eye and clock, with wave time fixed and temporal accumulation off.

## Replay

With the desktop preview on port 8080, use a fresh destination for each run. [Glass](glass.cjs) uses lab placement for both viewing distances. [Visit](visit.cjs) follows the public path. The afternoon and night walks also check that the caption returns to “Walking · Speakeasy”.

```powershell
$env:NIGHT = "1"
$study = "artwork/concepts/coastal-home/2026-12-30-lift-turn"
node "$study/glass.cjs" "$env:TEMP/booth-glass"
node "$study/visit.cjs" "$env:TEMP/booth-night"
$env:NIGHT = ""
$env:PM = "1"
$env:BUTTON = "1"
node "$study/visit.cjs" "$env:TEMP/booth-day"
```
