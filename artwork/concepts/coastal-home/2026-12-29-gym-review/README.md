# The gym garden, 29 December 2026

The [seven-page review](../../../../assets/pdf/coastal-gym-review.pdf) pairs [Plan F](../../../../docs/images/gym-garden-massing-f-2026-11-18.webp) with the [early view from the pool](../../../../docs/images/gym-garden-built-2026-11-19.webp). The plan gave the water wall room. At eye level, the lawn dominated and the planting looked detached from the basin.

Each of the next three sheets draws on a separate inspection of the digital house.

- [Glazing](../2026-12-29-gym-arch/README.md) compares 4.18 m of glass with a 6.22 m sill at the same scale. The six leaves stay folded open for visitors. The half-folded and closed views document fit tests.
- [Planting](../2026-12-29-gym-lawn/README.md) compares the gravel island and continuous bed from the same angle, then steps back to check the route to the gym.
- [Equipment](../2026-12-29-equipment/README.md) shows both sides of the plate rack, the new controls and the rower's rail. The first study caught the tail crossing the rail.

The [first review](first-review.pdf) ends there. The fifth sheet compares the [tail through the rowing stroke](../2026-12-29-tail-row/README.md) and the [garden in Pencil](../2026-12-29-ink-flow/README.md). Each pair uses matched views. The original three studies use different versions of the house.

The [five-sheet edition](five-sheets.pdf) preserves that comparison. [Above the bench](../2026-12-29-gym-light/README.md) supplies the new sheets on lighting and shade. The last table reads the survey directly.

## Rebuild and proof

The [editable generator](review.py) uses the archived images and the portfolio's Inter and Newsreader fonts. From the integrated site root, use Python 3.10 or newer with ReportLab, Pillow with WebP support and `fonttools[woff]` installed.

```sh
python artwork/concepts/coastal-home/2026-12-29-gym-review/review.py
```

On the isolated branch, `--source` pointed to the checkout containing all three studies. The PDF stays in the generator's checkout. In the earlier edition I rendered all five sheets with Poppler and inspected each image. I cleared the text from the mullions and widened the rowing crop to show the tail. Poppler confirmed three embedded fonts. Text extraction with pypdf confirmed the five bookmarks, one link per page, both sill measurements, units and clearances.

For the seven-sheet edition I rendered all seven pages with Poppler, checked the four views from the bench against the side canopy and verified seven bookmarks and seven links. The table on sheet seven matches the June readings in [survey.csv](../2026-12-29-gym-light/survey.csv).
