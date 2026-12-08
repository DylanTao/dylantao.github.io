# Afterglow: heat that spreads and lingers (December 7 to 8, 2026)

**What was being decided.** The Thermal look shows the house through a thermal camera, and Sirui said its heat was wrong. November 14: "really good heat simulation and temperature prediction" and "we have to make it really aesthetic"; December 7: "lighting induce heat residue upon the heat source". The job was a heat field of many sources (lamps, fires, the sun on the terrace, people) in which warmth spreads and lingers after its source has gone.

**The pictures.** Cooling after the heat left, from the field itself: the library sofa seat after he got up at 23:00, a bedroom wall 0.25 m from a lamp switched off at 03:00, and the terrace floor after the sun left it at 16:03.

![Residue: degrees after the heat left](residue-curves.webp)

Views across the house in the field, by day and night:

![Views in the heat field](views.webp)

**What was learned.** A seat cools fast (a body's warmth in a cushion is shallow: from about 28.7 to 21 °C in 15 minutes), a wall near a lamp from a lower start on the same quarter-hour, and a sunlit stone floor slowest of all (from about 26.7 to 21.6 °C over 36 minutes), which is what gives the look its afterglow at dusk. The work also found heat leaking where it should not (a bedside lamp warming the kitchen through the wall) and fixed it.

**What the final version chose (December 8, before the merge).** The look was held back because its first switch took about 1.3 s. The sight maps (which keep a lamp's heat on its own side of a wall) are now marched a slice at a time, about 2 ms a frame, nearest and strongest first; a source joins over about 300 ms when its map is ready, and a source without a map is not drawn, so nothing shows through a wall while they build. The longest thermal preparation fell from about 85 ms to about 12 ms. The switch is still slow: what remains is the driver compiling the heat shaders (about 0.9 s of waiting, then a stall of 0.5 to 0.9 s at the first heat frame while the two-target structure shader is compiled again for its real outputs), which slicing cannot reach. The instrument now ranges itself on the first drawn frame, so the dissolve lands on the settled picture instead of a second of near-even violet (strip below: choosing, the old look held through the compile, then the settled heat). The opened stair hall's lights are marched through the hall's own collision field; its handrail, ceiling lights and the passage read warm only on their own side of its walls. The Style chooser's Thermal picture is now drawn by the field (below: main's above, the field's below); in its fixed noon light the sun-warmed cliff reads near white, which is honest but harsh (a model's own reading).

![The opened stair hall in the field at 9 pm and by day](stair-hall.webp)

![The first switch, from choosing the look to the settled heat](first-switch.webp)

![The Style picture: before (top) and from the field (bottom)](style-picture.webp)

`thermal-world.mjs` here is the look's first heat model, removed from the site on this branch and kept for the record.

Branch `work/afterglow-heat-20261207`, open at the time of writing (first commit `56af9088e`). Full-size originals: `C:/dev/site-takeover-worktrees/tools/out/afterglow-heat/` (210 pictures: `iter/`, `views/`, `hall/`, `timing/`, `measure/`) and `C:/dev/site-takeover-worktrees/tools/out/afterglow-premerge/`. The brief: `C:/dev/site-takeover-worktrees/tools/notes/afterglow-heat-brief-20261207.md`.
