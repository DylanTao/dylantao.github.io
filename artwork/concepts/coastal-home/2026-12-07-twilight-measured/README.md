# Twilight, measured: the hour a house on a west cliff is for (December 7 to 8, 2026)

**What was being decided.** Seen from the sea across sunset and sunrise, the light let the house down when it should be at its best. At 4:15 pm the cliff was gold; by 4:35 a flat orange-red; nine minutes after sunset a dark maroon; then red again at 5:25 before going blue-black, and dawn was a muddy brown. The job was to make dusk, the blue hour, night and dawn true and beautiful by fixing the light's physics and the exposure, and to prove it with measurements.

**The series that started it**, twelve minutes of dusk from one place at sea (the earlier [dusk and dawn sheet](../../../../docs/images/architecture-2026-12-07/dusk-dawn-from-the-sea.webp) is in the repository):

![Twelve dusk frames from the sea](twelve-dusk-minutes-from-the-sea.webp)

**The measurement.** A light meter in the scene reads the CIELAB lightness and chroma of the sky, the sea, the cliff in sun and shade and the lit windows, against the sun's elevation, evening and morning, for December and June. Before:

![Colour curves before](colour-curves-before.webp)

After (work in progress on `work/twilight-20261207`, not yet merged):

![Colour curves after](colour-curves-after.webp)

**What was learned.** The curves made the fault visible as a shape: before, the cliff's lightness falls off a step and climbs again after sunset (the old gain followed the zenith and lifted up to 9.3 stops by -9°, and the night sky was added on a ramp outside it). After, the cliff and the ground only darken as the sun goes down. The fixes were physical: ozone absorption that turns twilight skies blue, a multiple-scattering table checked against measured twilight illuminance (0.006 lux at -12° against 0.008 measured), and an exposure curve built over every sunset bearing of the year.

Branch `work/twilight-20261207` (`5e4eb0f3a`, `69aa7a13c`, `a7fb84da8`), open at the time of writing. Full-size originals: `C:/dev/site-takeover-worktrees/tools/out/twilight/` (544 meter frames in `meter/dec/` and `meter/jun/`, before and after) and `C:/dev/site-takeover-worktrees/tools/out/dusk-20261207/`. The brief: `C:/dev/site-takeover-worktrees/tools/notes/twilight-brief-20261207.md`.
