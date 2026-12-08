# Twilight, measured: the hour a house on a west cliff is for (December 7 to 8, 2026)

**What was being decided.** Seen from the sea across sunset and sunrise, the light let the house down when it should be at its best. At 4:15 pm the cliff was gold; by 4:35 a flat orange-red; nine minutes after sunset a dark maroon; then red again at 5:25 before going blue-black, and dawn was a muddy brown. The job was to make dusk, the blue hour, night and dawn true and beautiful by fixing the light's physics and the exposure, and to prove it with measurements.

**The series that started it**, twelve minutes of dusk from one place at sea (the earlier [dusk and dawn sheet](../../../../docs/images/architecture-2026-12-07/dusk-dawn-from-the-sea.webp) is in the repository):

![Twelve dusk frames from the sea](twelve-dusk-minutes-from-the-sea.webp)

**The measurement.** A light meter in the scene reads the CIELAB lightness and chroma of the sky, the sea, the cliff in sun and shade and the lit windows, against the sun's elevation, evening and morning, for December and June. Before:

![Colour curves before](colour-curves-before.webp)

After, as merged:

![Colour curves after](colour-curves-after.webp)

**The same twelve moments after the change**, and one dusk frame at full width. The cliff goes peach, rose, lavender-grey, blue and then night, and never climbs back:

![Dusk from the sea after the change](dusk-from-the-sea-after.webp)

![One dusk frame after the change](dusk-shot-after.webp)

**What was learned.** The curves made the fault visible as a shape: before, the cliff's lightness falls off a step and climbs again after sunset (the old gain followed the zenith and lifted up to 9.3 stops by -9°, and the night sky was added on a ramp outside it). After, the cliff and the ground only darken as the sun goes down. The fixes were physical: ozone absorption that turns twilight skies blue, a multiple-scattering table checked against measured twilight illuminance (0.006 lux at -12° against 0.008 measured), and an exposure curve built over every sunset bearing of the year.

**What is still weak (the director's reading at the merge, December 8).** From the sea at nautical twilight the eastern sky is darker than the rock and near black for a few minutes. A full-moon sky reads slate brown-grey, not blue. The rooms were not part of this job. A first look in the browser found the cave study's first view nearly black from sunset through the night; that dark picture was not the light: it was the camera fault fixed in `4023ed8ee` (a fresh load under a stored preview hour showed the scene's raw start pose). After the fix the study at 4:56 pm is warm and clear under its lamp, and the onsen at 7:55 pm is dim (mean about 35 of 255) but readable. Part two of twilight is still the rooms' lamps, now judged from the real views.

Merged from branch `work/twilight-20261207` (`5e4eb0f3a`, `69aa7a13c`, `a7fb84da8`, `794a50c18`, `8c614f207`, `528ab2009`) on December 8. Full-size originals: `C:/dev/site-takeover-worktrees/tools/out/twilight/` (544 meter frames in `meter/dec/` and `meter/jun/`, before and after) and `C:/dev/site-takeover-worktrees/tools/out/dusk-20261207/`. The brief: `C:/dev/site-takeover-worktrees/tools/notes/twilight-brief-20261207.md`.
