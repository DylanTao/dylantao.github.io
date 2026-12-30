# From the sand to the beach lift

The terminal slab already meets the sand. Along a line 3 mm inside its outer edge, 1,199 downward rays placed the stone between 4.17 and 8.88 mm above the beach. Adding a raised lip would introduce another step. The two existing risers lead to a level turn and the car.

## Crossing

Run both scripts from the repository root with `$dir` set to this folder. They decode the shipped GLBs locally. No server, GPU or Blender process is required.

```powershell
node "$dir/crossing.mjs"
node "$dir/rays.mjs"
```

The Walk field uses the house, streamed details, coast, flora and hinterland. The visitor starts on sand at x −11.08, crosses the two steps near x −11.8 and −12.2, turns at (−13.51, −12.96) and reaches the call pad at (−13.51, −10.86). The empty car is called down. The visitor boards, rides up, walks back into the car, rides down and returns to the original position on the beach. The lift controls and moving gate barriers are active throughout.

All 80 round trips passed, with no blocks or wet states. The largest change of foot height while walking was 119.82 mm. [The summary](result.json) combines four update rates (15, 30, 60 and 120 Hz), two speeds (2 and 4.2 m/s), five offsets from the approach centre (0, ±215 and ±250 mm), and two flat water levels (−7.35 and −6.85 m). The higher level is a synthetic stress check. Neither level reproduces the time-varying surf.

At x −11.33 the available capsule centres sampled every 5 mm span −350 to +250 mm around z −12.96. Elsewhere along the sampled steps the range reaches +355 mm. A waypoint deliberately outside the opening can catch on the jamb. These limits describe the visitor's centre, not the physical width of the opening.

## Which stone is grey?

[Camera rays](rays.json) use the recorded Walk eyes, a 62° vertical field of view and 1024 by 640 viewport. The two views are called `steps` and `in`. The low wall caps hit the cliff foundation at y −5.2689 m. The landing and treads hit the embedded lift walk at y −6.4502, −6.5700 and −6.6898 m. Both carry golden coastal sandstone with linear base RGB (0.62, 0.43, 0.265). The grey vertex colour multiplies that base. The cap normals point straight up, while the treads have smoothed vertex normals. The original grey appearance cannot be attributed to a different material on the caps.

The ray data records geometry, source colour, interpolated normals and material identity. It does not measure the light transport, screen colour or changing surf. Use rendered views to judge any finish change.
