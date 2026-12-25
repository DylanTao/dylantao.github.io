# A seat by the fire

On December 24 Sirui asked for another look at “lots of lighting in the 3D environment” and “some weird geometry issue”. I visited each listed room, the outdoor stops, the cutaway and the coast at 13:00 and 22:05. The screen crossing the bath was a camera problem. The lamp on the ledge was already there.

## Light across the room

![The study, bedroom and bath at 22:05, before on the left and after on the right](dusk.webp)

The study uses the same view in both frames. The output shader gives shaded wood and cloth a little more light before the display transfer. It scales the three channels together. Pure black and luminance above one third stay unchanged. This uses the existing output pass. The bedroom and bath pairs also change camera position. The visitor now looks along the bed and past the divider to the rim of the bath. Collision checks still apply. The library doorway frames the chair and desk together.

In the 22:05 study frames, 28.78% of the original pixels fell below 0.005 relative luminance. With the new curve that share fell to 13.04%. Both frames had fewer than 0.01% of pixels over 0.98. This comparison uses linearized sRGB from two rendered frames, with the same camera and an animated fire. It describes the image, not the brightness of a physical display.

The living room's hanging fire had no point source of its own. The bowl outdoors has a different position and a different schedule. A warm light at the indoor hearth now reaches the seat after dusk. It takes the tenth available point in the living area. The direct-light test checks the sofa, the kitchen and upstairs separately. The solar and indirect light tables remain independent of this local light.

## Seeing the face

![Rear-facing comparison and whiskey by the library fire above, with the living room and gym below](faces.webp)

The old size check accepted both library frames. The head took up 10% of the picture looking away and 13% facing into the room. The new [lab probe](face.json) projects vertices weighted to the head and compares the head’s forward direction with the direction to the camera. The two cosines were −0.79 and +0.89. A value below −0.15 flags a rear view for review. The probe separately reports clipping. It cannot tell if a prop hides the face.

The lower row shows two closer camera trials. The lounge keeps the flue off the face. The final gym view aims another 10 cm higher to leave room above the hair. These are samples of the activity, with different arrival figures possible. The full training session was not measured frame by frame.

![Four samples of breakfast, from the table through standing at the counter, at 390 pixels](breakfast.webp)

The breakfast walk explains why a view can be from behind. The visitor can see the counter while the figure grinds coffee. None of these four samples clips the head. I kept the wider kitchen view.

## What does the tap do?

![The noon room and the temperature scale on the live home page](thermal.webp)

A tap in Thermal print can play a note when both music and effects are on. The listener requests one temperature reading, normalized to the current scale, only for a deliberate tap. With the site audio graph running, the live click raised the played count from zero to one. A drag left it at one. In this capture the 3D switch opened at 142 px, below the 60 px header.

## Replay

From the repository root with the local preview up, compare the Thursday evening library view to a deliberately rear-facing control.

```powershell
$dir = "artwork/concepts/coastal-home/2026-12-25-light"
node bin/lab_scene.cjs .jekyll-cache/visual-qa/library --base=http://127.0.0.1:8080/ --w=1440 --h=1000 --clock=2026-12-10T22:05:00-08:00 --live --live-paths=assets/js/home-scene --patch=$dir/face.json --actions=@$dir/check.json
```

Only the lab uses the probe. Source captures and replay files are in `tools/out/20261225-light/` on the PC. The daylight and night passes used `sweep.json`. The second night run used `check.json` there, where the attempted arrival hall room shortcut timed out. The hall belongs to the destinations list and was covered by both full sweeps. The remaining captures used `variants.json`, `after.json` and `heat.cjs`. The luminance comparison used `luma.cjs` with `night-study.png` and `n2-study.png`. The later clock changes in the first probe log kept the manual rear camera and are excluded.
