# How far can a window reach?

Three small windows in the roof were meant to bring the morning into the bedroom, noon into the study and the afternoon into the gym. From the gate I barely notice them. Up close the first one floats.

![Two garden views. From left to right, the original design, the lower box and the pitched glass roof. Each column uses the same cameras.](garden.webp)

## In the garden

I borrowed the bronze and glass lanterns from the [December drawings](../../../../docs/house/sea-front-massing.md). In the current house the stone under the study lantern is 78 cm below its base at the centre. The bedroom window crosses the joint between two pieces of roof, directly above a pillow.

I tried a smaller frame, 80 by 120 cm, with a stone base fitted to the slope. The bedroom window moved towards the chair. The last version folds two panes of glass over a narrow bronze ridge. I prefer this one. The opening itself faces the sky and the frame stays close to the garden.

| Room    | Centre in the model, x and z (m) | Roof heights under the new frame (m) | Distance down to the ceiling (m) |
| ------- | -------------------------------- | ------------------------------------ | -------------------------------: |
| Study   | −10.4, 5.5                       | 10.37–10.68                          |                             5.09 |
| Bedroom | −7.2, 4.6                        | 8.93–9.46                            |                             4.42 |
| Gym     | 8.4, 6.3                         | 8.04–8.10                            |                             4.46 |

A grid of 117 rays per frame lands on one roof piece in each case. Some of those rays meet plants first. The study sits in a patch of ice plant. All three frames would need the planting trimmed back. The roof and plants in the visitor's house are intact.

![The pitched glass proposal from the entrance, the water and above. Most of the change is visible only from above.](estate.webp)

## Inside the rock

I checked the sun every minute from 5 am to 8.29 pm in La Jolla on four dates. A straight hole with dark sides admits no direct sun at 9 am in the bedroom or 4 pm in the gym on any of them. In June at noon just 0.10% of the study aperture has a direct path.

What about a reflective lining? In an ideal straight shaft I counted the wall reflections for each direction across a uniform sky. With black walls about 1% of the light entering the study shaft comes out at the ceiling. If a mirror returns 90% at each bounce, that rises to 48%. A check at twice the sampling resolution changed the estimates by less than 0.02 percentage points.

This calculation ends at the ceiling. It omits glass losses, the bronze bars, planting, weather and the spread of light across the room. The garden pictures show temporary models in the browser. There is no hole under them. Before cutting the roof in the house, compare the light on the books and desk with a lined shaft in a separate model.

[The calculation](well.mjs) uses the same sun as the house. [All twelve checks](shaft.csv) include the change from an 80% to a 95% reflective surface. To repeat them, run `node artwork/concepts/coastal-home/2026-12-29-high-light/well.mjs` from the site root. The measured sections, placement tests, browser studies and original views are on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-roof/`.
