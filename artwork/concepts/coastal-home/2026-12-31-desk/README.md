# Two legs and a second laptop

December 31, 2026 · W20 · Study

Sirui, dictating on December 31:

> "... you should make the screen thinner and stand on two legs for the 43-inch screen, and then so it's more stable than have a chunky thing on the back. Just in general makes the thing a bit smoother and a bit more balanced. Other than having the LG Gram 17-inch laptop like the Pro, I now also got the new black MacBook Pro M6 chip one. So also add that into my room, I guess."

![Over his left shoulder, before and after](shoulder.webp)

![From behind the desk, before and after](behind.webp)

The big screen used to carry a box on its back and stand on one post. It is now 9 mm deep at the edge and swells smoothly to 23 mm in the middle. Two legs stand 70 cm apart. Each reaches 7.5 cm in front of the glass and 15.5 cm behind it, so the screen's weight falls between its feet.

The second screen still turns toward him, on a slim stem with a low oval foot. Its middle is level with the big one's. It stands 5 cm further back, which closes the gap between the two pictures and leaves the papers clear.

The black MacBook Pro sits between them, within reach of the keyboard. Its screen has the notch and a small sunset. On the lid, where a maker's badge would be, there is a sun over two lines of sea. The LG gram stays under the lamp on the other side, so each half of the desk has one laptop.

## Sizes

| Piece               | Size used                                                                | Source                                                                                 |
| ------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| 43-inch Samsung M7  | 965.5 × 559.8 mm. Published depth 25.7 mm, drawn at 23 mm                | [Samsung](https://samsung.com/my/c/p/LS43DM702UEXXS)                                   |
| Second screen       | 31.5 inches of glass, the size he chose from the PC's reading in October | He called it 34 inches on December 31. See W20 in [the list](../../../../docs/todo.md) |
| LG gram Pro 17      | 378.5 × 264.2 mm                                                         | [LG](https://www.lg.com/us/laptops/lg-17z90sp-g.aab6u1-gram-laptop)                    |
| 14-inch MacBook Pro | 312.6 × 221.2 × 15.5 mm, space black                                     | [Apple](https://support.apple.com/148300)                                              |

The builder measures each finished sheet of glass across its corners: 43.0, 31.5, 17.0 and 14.2 inches.

## In the seven looks

![The desk at 3:20 on a December afternoon in the seven looks](looks.webp)

The four sheets of glass share one mesh and one 512-pixel picture. The old code counted 24 corners and guessed the display from its edges. The new code follows each connected sheet, measures its width in metres and gives it the matching part of the picture. [A test](../../../../test/coastal-study-displays.test.mjs) reads the delivered model and checks the four sizes and that no picture is stretched.

In Thermal print both laptops glow. The MacBook's black coat radiates well, where bare aluminium would mirror the room.

## What stayed the same

The builder compares every other mesh in the house before and after, and none moved. Seven materials in the study were lit again. The whole-house overlap audits kept their totals: 47 pairs and 0.8556 m² in the source, 43 pairs and 1.406 m² as delivered. The study's model grew from 71.7 to 75.0 kB compressed.

## Repeating the work

The starting house is `artwork/coastal-home/coastal-home.blend` at `2c9c8ccaf5`. From the repository root, with Blender 4.5.9 and a fresh scratch folder `$d`:

```powershell
$j = "artwork/concepts/coastal-home/2026-12-31-desk"
blender -b --factory-startup --python-exit-code 1 artwork/coastal-home/coastal-home.blend --python "$j/fit.py" -- $d
```

Copy `fit.blend` to `baked.blend` and the baseline baked-light report beside it. Run `bin/bake_coastal_light.py` on that copy with `--prefixes=study__matte black device,study__monitor screen glass,study__black magnesium laptop,study__space black aluminium,study__screen code,study__milky veined marble,study__indigo textile` as one argument. Export with `bin/optimize_coastal_exports.py --only=room-study --active-geology-ao`, then pack with `bin/pack_coastal_room_reports.py`. Last, run `node bin/bake_coastal_static_light.cjs --refresh-lounge-solar` against a local preview.

The loading screen's pen drawing of the study was traced again the same day, so the picture that waits for the room shows this desk.

The close views, the trial fits, the audits and the full-size frames are kept in the Windows archive under `tools/out/2026-12-31-desk/`.
