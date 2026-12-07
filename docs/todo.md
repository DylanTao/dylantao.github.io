# The todo list

Everything open on Sirui's site, in priority order, for any model on any machine. Started by Claude (Opus 5.5) on November 17, 2026. Keep it current: whoever works an item updates its **State**, adds what was learned under **Progress**, ticks what is done, and commits.

**Read first.** AGENTS.md, then `docs/creative-direction.md` (who does what, the reference works with links, and the briefs). Sirui's own words for every request are in `docs/november-2026-takeover.md`, "What Sirui has asked for"; where a brief and his words disagree, his words win. The mood is calm and beautiful, never eerie. Verify in the browser yourself before showing him anything, and never show him a broken capture.

**Machines.**

- **PC.** The desktop has the RTX 3080 Ti. Performance comparisons made there retain that hardware baseline. Native authoring and reference renders also run on the laptop.
- **Laptop.** Codex on GPT-6.2 Astra leads here with local Blender 4.5.9, CPU Cycles, Intel Arc WebGL and Playwright. Reserve the desktop for like-for-like RTX measurements and large overnight renders.
- Never rent cloud GPUs (Sirui, November 15). Each machine keeps its own Google Analytics key in its Downloads folder.

**Direction, November 19.** Sirui placed creative direction and development of the whole site with Codex on GPT-6.2 Astra. Sol can support mechanical work. The lead judges concepts against his references, implements them and checks what visitors actually see. [Design process](creative-direction.md#from-a-visitor-view-to-a-playable-design).

**Direction, December 6.** On the PC, Sirui has Claude Fable 5.2 directing and reviewing while Opus workers do the routine work in their own worktrees. The list from his walk through the house that evening is the next section.

**Direction, December 7.** Sirui asked for a record of what he wants, so that later models can critique for him ([what-sirui-wants.md](what-sirui-wants.md)), and for every look to become a whole world ([look-worlds.md](look-worlds.md)). The three December 7 sections below are the working lists: the homepage desk (H), the mug, the spill and the architecture (M), and the looks, the panel and Duh (L, P, D).

**Images.** Original concepts, material studies, prompts and same-view playable frames are in the [coastal concept archive](../artwork/concepts/coastal-home/2026-11-19/prompts.md). Earlier review images remain in `docs/images/`. Other designers’ work is linked at its source.

## December 6 walk-through: what Sirui found in the 3D home, and where each fix lives

Sirui walked the house on the evening of December 6 and sent fourteen screenshots. His words are in [the takeover notes](november-2026-takeover.md) under "December 6, evening"; the screenshots are in `docs/images/walkthrough-2026-12-06/`. This is the working list for all of it. Each item says what he saw, what is known, where the code or the model lives, and its state. He asked for these notes so that a later model can find anything that was not fixed well: keep them current, and write down what you tried even when it failed.

**How the work is run.** Sirui, December 6: "you can stay on fable but do most dumb work with opus". On the PC, Claude Fable 5.2 directs and reviews; Opus workers do the routine work, each in its own hand-made worktree under `C:/dev/site-takeover-worktrees/` (the Agent tool's own worktree isolation fails on this PC). The coordinator squashes each finished branch onto `main` and removes it. One junction, `C:/dev/site-takeover-worktrees/node_modules`, points at the main checkout's `node_modules` so tests and Prettier run in any worktree beside it; in a worktree run Prettier with `--end-of-line auto`.

**Looking at the house without a four-minute build.** With a preview running on port 4101:

- `node bin/lab_scene.cjs <outPrefix> --visitor --clock=2026-12-06T15:40:00-08:00 --actions='[{"fullscreen":true},{"dest":"entrance"},{"walk":true},{"frames":{"ms":4000}},{"evidence":["drawCalls","triangles"]},{"shot":"entrance"}]'` drives the 3D home and saves what a visitor sees. `--live` serves the working tree's scene modules and models over the built site (set `SITE_ROOT` to use another checkout). Its header lists the actions: rooms, destinations, walking, standing at a point, a free camera, the clock, looks, frame timing.
- `node bin/lab_page.cjs <route> <outPrefix> --css=<file> --live --visitor --clock=<ISO> --actions='[...]'` does the same for any page, and `bundle exec ruby bin/lab_css.rb <out.css>` compiles the stylesheet in under a second for its `--css`.
- Without `--visitor` the page knows it is automated and holds still (reveals shown, canvases draw one frame). Use it to see what a person sees.
- `python bin/lab_sheet.py <out.png> <columns> <tileWidth> <images...>` makes a labelled contact sheet.

**Measured on the RTX 3080 Ti before any of this work** (headless Chromium on the real GPU, 1600 by 900, automatic quality, 3:40 pm, photoreal):

| Where                            | Frames a second | Draw calls | Triangles |
| -------------------------------- | --------------- | ---------- | --------- |
| Homepage card, a room            | 18.9            | 761        | 2.00 M    |
| Full screen, orbiting            | 19.2            | 945        | 2.19 M    |
| Walking at the clifftop entrance | 8.8 to 9.3      | 3,565      | 4.8 M     |
| Walking on the upper floor       | 10              | 3,580      | 4.9 M     |

The resolution governor was already at its floor (0.8) while walking, so the walk is bound by draw calls and the CPU, not by pixels. The scene was ready about 26 seconds after the click. One frame of 16.6 seconds was recorded somewhere between load and the first steps.

### The list

State words: **open**, **in progress** (with who), **done** (with the commit), **done, weak** (shipped but worth a better pass, with the reason).

| #   | What he saw                                                                                                        | State                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | Pressing V to walk lags with nothing on screen                                                                     | done, on `main` (the pill and the worker; a cold walk still takes 6 to 12 s)                                                                                                                  |
| W2  | Slow even on the 3080 Ti; should be fast on every class of hardware                                                | partly done on `main` (three changes); open: the entrance walk is about 11 frames a second and Whole home blocks 15 to 17 s the first time                                                    |
| W3  | Clifftop stair: water, headroom, light, tread texture, flat walls, no light under the rail, grass through the wall | being installed with a lit hall, `work/stair-hall-20261207b`; move A in [the architecture review](house/architecture-review-2026-12-07.md)                                                    |
| W4  | The stair tunnel: closed in, dark, blotchy light                                                                   | being installed, same branch; the builder first finds why the hall rendered black                                                                                                             |
| W5  | Private living: the sloped box in the floor, and the dark back of the room                                         | being installed, same branch                                                                                                                                                                  |
| W6  | Interior lighting in general, and the pattern on the sea through windows                                           | open                                                                                                                                                                                          |
| W7  | Full screen arrives at the entrance instead of at what Sirui is doing                                              | in progress, `work/fullscreen-shot-20261207`                                                                                                                                                  |
| W8  | The "Find your way" menu and the Back, Walk and Jump buttons                                                       | brief written (`menu-map-brief-20261207.md` on the PC): the menu as a small elevation of the house drawn from its own data, a glass sheet, one family of buttons. Starts when the PC has room |
| W9  | No cue while the drawn look changes                                                                                | done, on `main` (the dissolve and the cue)                                                                                                                                                    |
| W10 | Tea garden: more zen, more carefully decorated                                                                     | open                                                                                                                                                                                          |
| W11 | Swimming                                                                                                           | open                                                                                                                                                                                          |
| W12 | The speakeasy                                                                                                      | open                                                                                                                                                                                          |
| W13 | The onsen is not a room you could heat                                                                             | open                                                                                                                                                                                          |
| W14 | The gym screen: too busy for data that changes rarely, and wrong in the drawn looks                                | done, on `main`; weak: the Brushwork band has low-contrast text and the Field notes band is busy                                                                                              |
| W15 | The far view, and detail that pops in                                                                              | in progress, with W1 (soft arrival); far land open                                                                                                                                            |
| W16 | Hard colour edges on the pages in the drawn looks                                                                  | done, `1d34b5715`                                                                                                                                                                             |
| W17 | The mug drawing looks off                                                                                          | in progress as M1, `work/mug-form-20261207`                                                                                                                                                   |
| W18 | The spill: coffee on the desk and on paper, running over the edge and dripping                                     | in progress as M2, `work/mug-spill-20261206`                                                                                                                                                  |

### W1. Walking starts with a freeze and no cue

"when i clcik v to wak, there is some lag, if there need to be some laoding, plz amke sure there is great loading aniamiton".

- The Walk button is `[data-world-walk]` in `_includes/home/world_controls.liquid`. `assets/js/home-scene/walk-controls.mjs`: `toggle`, `enter()` (its `!geometryReady()` branch sets `pendingEntry` and shows nothing), `prepare()`, `syncChrome`.
- `controller.mjs`: `loadWalkDetail()` fetches eleven `detail-*.glb` files plus the bedding in one `Promise.all` and never calls `compilePrograms`, unlike `loadDestinationDetail`; `loadSceneDetail()` adds each root at once; `colliders.mjs` `addRoots()` copies mesh data on the main thread.
- Feedback that already exists: the `[data-world-progress]` bar and `[data-world-status]`, `showHint(text, ms)`, `compilePrograms` (`program-warmup.mjs`).
- The brief given to the worker: a small pill at the bottom of the view with one plain line and a thin progress line fed by real work, started one frame before the heavy work and animated only with `transform` and `opacity` so it keeps moving through a stall; nothing shown when entry takes under about 150 ms; programs compiled asynchronously and work split across frames; walk detail warmed while idle.

### W2. Speed

"seem to be siome perfoamnce issue even on my 3080ti gpu pc ... optmized at all level of hardsware".

- The numbers above are the baseline. Suspects, none yet confirmed: three's transmission pass redraws the opaque scene whenever a transmissive material is in view (the rill's water in `arrival-rill.mjs` has transmission 0.88; glass); every streamed detail file is visible at once while walking; thousands of small static meshes that share a few materials; `syncCutaway` walks the whole world every frame; a search for the coffee cup every frame; full screen asks for 8.3 megapixels at density 2 (`resolution.mjs`); the haze marches up to 48 steps (`haze.mjs`); each drawn look adds a second scene pass.
- Where to look: `quality.mjs` (tiers and the governor), `resolution.mjs`, `detail-levels.mjs`, `shadow-cache.mjs`, `gpu-timer.mjs`, `perf-overlay.mjs` (`?perf=1`), `bin/measure_coastal_*.cjs`, `docs/performance-notes.md`.
- The governor has no lever when the frame is bound by the CPU: lowering resolution does nothing for draw calls.

### W3. The clifftop stair

![The entrance stair under the glass canopy](images/walkthrough-2026-12-06/01-entrance-stair-canopy-rill.webp)
![Grass through the wall and the loose dark tube](images/walkthrough-2026-12-06/02-rill-grass-and-loose-light.webp)

"water simualtion feel bad, also i feel i mgith hit my head, here, also light simmualtion is not good here. and stairs texture seem ugly and off, also the wall is also too falat and the stair is also ugly and alos there could be subtl elighting undereanth the handrail"; "why grass sticking out".

What the model is (web axes: x north, y up, z inland; Blender is z up with web z = −Blender y):

- The stair is `bin/coastal_arrival_straight_b.py` `build_straight_arrival()`: 2.2 m wide, 48 risers of 0.173 m, going 0.28 m, three flights of 15, 16 and 17 with two 1.4 m landings, from the clifftop at y 8.30 (z 30.66) down to the oak pivot door at z 11.55. Treads are `core_arrival_B_treads__pale oak`, 24 mm thick, on `core_arrival_B_stair_support` in warm cut stone. Walls `core_arrival_B_west_wall` and `east_wall` stand 2.95 m apart and reach y 10.5.
- **The low slab** is the leading edge of `core_arrival_B_continuous_soffit` at z 27.62, where the open upper flight goes under cover. Its underside is 2.20 m above the stair's pitch line: about 2.05 m straight up from a nosing and only 1.72 to 1.74 m measured square to the slope, which is what the eye reads. `test/coastal-interior.test.mjs` pins `minimumHeadroom` at 2.05 or more and equal to `manifest.entrance.headroom`.
- **The loose black "light"** is a rain spout, `core_entry_leaf_outlet__dark bronze` (a 43 mm tube at x −1.84 to −1.37, y 6.40 to 8.23, z 27.6), made in `bin/coastal_passage_renovation.py` `glass_canopy()` with the four glass leaves, their gutter and rain chains. It reads as a broken lamp.
- **The grass through the wall** is drift bed 2 in `bin/coastal_entry_garden.py` `drifts()` (centre x −2.10, z 27.0, 0.6 by 1.35 m): it straddles the west wall and the rill. The clearance check further down that file only covers x −0.92 to 1.31. It ships in `detail-entry-art.glb`.
- **Tread stripes**, a guess not yet tested: the wood shader's grain is drawn in world space (`realism.mjs`, wood "kind 1", `sin(p.x*115…)`, a 5.5 mm period along x) and the treads run along x, so the grain crosses them front to back and aliases. `materials.mjs` has the other wood path.
- **Handrails** come from `bin/fit_coastal_arrival_garden.py` `handrail()`: oak, and only on the open flight (z 31.53 to 27.74). The covered flights have none, and nothing lights them.
- **Lamps**: three bronze and opal wall lamps from `bin/coastal_arrival_b_garden_lights.py`, on the "steps" schedule (0.45 times darkness), so they are off by day.
- **The water** is `assets/js/home-scene/arrival-rill.mjs` `createArrivalRill()`: a strip of physical material with transmission and normals from travelling cosines, set by `config.entrance.rill`. Nothing is simulated: no foam where it steps down, no pooling on landings, no sound of falling. The bed and kerbs are in the stair script (x −1.47 to −1.07).

### W4. The stair tunnel

![The stair tunnel](images/walkthrough-2026-12-06/03-stair-tunnel.webp)

"weird, shadow and lighting and also too closed here, feel very hard to breath and too copmress saptially and ugly. many lgihtiung off, and weirdly dark, design and think like a real arhcitecutre, interior designer, and also gamer devleoper and graphics otpmzier researher".

- Below z 27.62 the same stair runs about 16 m under the soffit between walls 2.95 m apart: a slot 2.2 m high over the slope with a channel of water down one side. The middle landing (y 2.59, z 18.6 to 20.0) opens east through `core_arrival_B_upper_link_*` (`bin/coastal_arrival_upper_link.py`) to the upper floor.
- **The glows without lamps** are emitters left from October's arrival hall, which this stair replaced: `interiorLights.entrance` in the manifest (points at [0, 2.9, 17] and [2.65, 4.7, 16.9]); `arrival-daylight-0/1`, whose fixtures now sit hidden above the soffit (`bin/coastal_architecture_finish.py` `hall_light()`); `arrival-rail-a/b/c` and `arrival-well-wash`, a line that passes through both walls (`bin/refresh_coastal_arrival_hall.py`); `back-wall-graze`; `portal-brow`.
- **Why it is dark and blotchy**: the static light cage "arrival-hall" (x −3.4 to 3.3, y −0.05 to 6.9, z 16.4 to 23) still has the old hall's shape. All eight of its probes stand outside the tunnel's walls, in the sealed void the hall left behind, and one is invalid. The lengths z 11.55 to 16.15 and 23.25 to 27.62 are in no cage at all and take the open-sky fallback. `roomAt` also assigns the stair to the rooms behind its walls.
- The old hall's void (x −3.40 to 3.30, z 16.40 to 23.00, ceilings at 6.0 and 7.6) is still there around the tunnel (`bin/coastal_arrival_hall.py`). That is room to give back to the stair.

### W5. Private living

![The sloped box in the floor](images/walkthrough-2026-12-06/05-private-living-stair-box.webp)
![The dark back of the room](images/walkthrough-2026-12-06/06-private-living-dark.webp)

"wwhat the fuck is this ugly geomtry in the lviign quarter. unnecysarily there and make walk aroudn harder. could be coutner space with wooden, nice minfridge and mini-bar setup, etc. bro, another super dark spot."

- The box is the top of the stair's soffit and of the first flight's walls, rising through the slot the old hall left in the upper floor (z 14.50 to 15.60, x −2.04 to 2.04; `SLOT` in `bin/coastal_arrival_hall.py`, `NOTCH` and `build_floors()` in `bin/coastal_shell.py`). The soffit's top crosses the floor (y 2.6) at z 14.98 and stands 0.39 m proud at the back wall. Its guard is `core_arrival_living__honey ash` and `__brushed brass`.
- What can be cut is set by the headroom of the stair below: the underside must stay above about 2.51 at z 15.0 and 2.89 at z 15.6. So the floor can run flush from z 14.5 to about 14.95, and a counter 0.45 m or taller over x −1.71 to 1.46, z 14.95 to 15.62 can swallow the rest. That counter is the timber bar with a small fridge that he asked for.
- The dark: the room's light cage (x −4.3 to 1.3, y 2.55 to 4.7, z 10 to 12.8) stops short of the back of the room (z 12.8 to 15.6) and of everything east of x 1.3; the static field carries sky light only, with no bounce of direct sun; the reading lamp (`bin/coastal_private_reading.py`, schedule `privateReading`) gives 0.16 times darkness unless Sirui is there; honey ash is nearly black as a material (albedo 0.13, 0.085, 0.055).
- The white block in the second screenshot has not been identified. It may be the onsen's ledge seen across the void.

### W3 to W5. The stair hall and the bar: designed and measured, not yet built (December 6, late)

Claude on the PC ran out of tokens before building this. Nothing in the house file changed (`coastal-home.blend` is still sha256 `55860de2…0483`) and the build script is not in the repository yet. Everything a builder needs is below. Coordinates are the web scene's: x north, y up, z inland.

**What is wrong.** The straight stair of October 25 runs its whole length in a stone tube: a lid 2.2 m above the pitch line between two walls 2.95 m apart. The tube passes straight through the hall of October 24, which is still there and sealed off: x −3.40 to 3.30, z 16.40 to 23.00, floor 0, rock ceiling 6.04, three round skylights over the stair, and a light well along the west wall (x −3.40 to −2.20, z 17.68 to 21.8) that climbs to the garden pavilion roof at 9 to 10 m. The light cage `arrival-hall` puts its eight probes in the sealed void beside the tube, so the stair is lit from a dark room. In Private living the "ugly geometry" is a guarded hole in the upper floor (x −2.04 to 2.04, z 14.50 to 15.60) with the tube's lid rising through it and open gaps down to the ground floor on both sides.

**The design.**

- Porch, z 27.62 to 31.86: unchanged.
- Open court, z 24.46 to 27.62: cut the earth over the upper flight and landing away to the sky. Raise both walls to a level kerb at 8.621 (where the old wall top meets it at z 27.62), fill the 7 cm slots behind the walls, and stand a slender dark bronze guard on the kerbs and on the beam under the garden path. Remove the rain spout `core_entry_leaf_outlet__dark bronze` and every grass island that reaches inside x −1.80 to 1.55 for z 24.4 to 31.9; the grass blades reach x −1.40 today, which is the "grass sticking out".
- Gate under the garden path, z 21.45 to 24.62: a stone lid 2.6 m above the pitch line (the tube had 2.2). A beam at z 24.46 to 24.62 carries the path edge; the path stones end at z 24.437, so the cut must not start seaward of 24.46.
- Stair hall, z 16.36 to 23.04: remove the lid and the west wall. Extend the east wall to the ceiling so the upper link and the east void stay hidden. The ceiling over that wall is not flat (6.04, rising to 7.8 between z 17 and 19.9), so sample it with ray casts every 2 cm and build the wall top from the samples. Fill the west strip (x −3.40 to −1.567) with six stone beds that climb with the stair: z 16.40–17.50 top 1.98, 17.50–18.62 top 2.67, 18.62–20.02 top 2.95 (beside the landing, with a slender maple under the light well), 20.02–21.14 top 3.36, 21.14–22.26 top 4.05, 22.26–23.00 top 4.51. Each top is 5 cm above the rill kerb at its inland end. Pea gravel, moss mounds, ferns, a few stones.
- Passage and first flight, z 11.55 to 16.36: keep the low lid exactly as it is (cut `core_arrival_B_continuous_soffit` at z 16.358 rather than replacing it). It is the short compression before the pivot door and the sea, and it keeps the route's minimum headroom at 2.0555 m.
- Handrail: one oak rail on the east wall at x 1.264, the porch rail's section (0.031 by 0.025), 1.132 m above the pitch line, in two runs either side of the upper link's doorway (z 18.80 to 19.96). It starts 2 mm down the slope from the porch rail's end at (z 27.74, y 7.628). A thin warm strip under it carries `installationGlow: "arrival-handrail"`, with matching `installationLines`.
- Private living: remove the guard (all of `core_arrival_living__brushed brass`; the honey ash islands inside the hole, keeping the valance and skirtings). Close the two side gaps with slab (y 2.362 to 2.578) and lay boards on the existing module (first board x −1.971, pitch 0.2629, y 2.581 to 2.602). Boards over the lid must stop at z 14.964, because the lid's top reaches board level at z 14.97. Build a honey ash bar with a honed travertine top: x −2.038 to 1.92, front z 14.90, top 3.524; eight plain doors over the lid; an open bottle rack in the west bay; a 40 cm fridge behind dark glass in the east bay; a slatted ash wall behind; a shelf at 4.22 with a light under its front edge. The existing `back-wall-graze` line above it should be on by day too.

**Measured on the house file, and easy to get wrong.**

- The hall's seaward wall is bare rock at z 16.36 with the cut of an older stair in it: a recess back to z 15.72 under a line that climbs from y 3.45 at x −3.35 to 5.3 at x −0.3. Cover it with a sandstone liner at z 16.362 to 16.40 up to y 6.036, with the passage mouth cut out (jamb at x −1.595, head at y 3.391).
- The inland wall is a liner at z 23.00 for x up to −2.20 and bare rock at 23.04 east of it. Add a liner return (x −2.198 to −1.595, z 23.002 to 23.038) and cut the west wall back to 23.04.
- At x −1.775 to −1.705 a 7 cm slot beside the tube runs through the house's back wall; a ray from the hall reaches the kitchen door. The liner and the first bed cover it.
- `onsen_shadow_vault` is a shadow-only curtain at x 1.8 to 1.9 through the east end of the bar. Audits skip it and it does not render.
- Two brass ceiling lights (`core_finish_hall_daylight_0/1`) hang at (0.15, 5.96, 18.65) and (0.15, 5.96, 20.75) and become visible; keep them.
- The cliff is cut with `splice_cut` and `excavation_scope` as in `bin/coastal_arrival_straight_b.py`. Make the cutter 5 mm wider than the old bore (x −1.78 to 1.53) with its floor on the old lid line, so no new face lies on an old one.
- New solids keep a 2 mm gap from their neighbours. Leaves, stones, bar ware and rails carry `noOcclusion` so they stay out of the static light field, which has about 3,700 triangles to spare.

**After the geometry.** Write a new receipt and run `bin/verify_coastal_arrival_straight_b.py`. Its rule that a closed door shows under 2% sky and sea at every station will fail in the open court; change it to count sea and horizon only, and say why (Sirui asked for the stair to be opened; the sea is still held back until the door). Then the chain in "Before changing the house's geometry". In the manifest: move the `arrival-hall` cage so its probes stand in air (y about 3.2 to 6.8, or let a region name its own probe box), cover z 11.1 to 15.6 and 23.2 to 24.24 with arrival receivers, remove the stale `arrival-rail-b`, `arrival-rail-c` and the bodiless point at (0, 2.9, 17), and re-aim `arrival-well-wash` at the beds. Still to decide once it stands: travertine treads instead of oak under an open sky, and a coursed-stone shader for "warm cut stone" so the walls stop reading flat.

**Read-only probes kept on the PC** (not in the repository): `C:/dev/site-takeover-worktrees/tools/probe_volumes.py`, `probe_alcove.py`, `probe_materials.py`, `inspect_hall.py`, with their output in `tools/out/stairhall/` and `tools/out/hall/`, and the pipeline scout's report in `tools/notes/scout.md`.

**The four workers, stopped at the token limit.** Each has its own worktree under `C:/dev/site-takeover-worktrees/` and nothing is merged.

- `work/gym-screen-20261206` (W14): finished, one commit, not yet reviewed. Before and after sheets are in `tools/out/gym-screen/`. It needs the static light re-bake after merging.
- `work/scene-loading-20261206` (W1, W9): one commit and four uncommitted paths.
- `work/scene-speed-20261206` (W2): two commits and one uncommitted path. Measure its frame rates again on a quiet GPU before believing them.
- `work/mug-spill-20261206` (W17, W18): one commit and five uncommitted paths. Expect art-direction notes on the mug.

**A shell lesson.** On this PC a Bash heredoc fails if its text holds an apostrophe, and a command over about 32,000 characters fails outright. Write long files with the Write tool.

### W6. Interior light, and the pattern on the sea through windows

![The pattern on the sea through the arched window](images/walkthrough-2026-12-06/07-arch-window-sea-pattern.webp)

"some wrong lighitng for itnerior of house, and the light scatter when looking outside the window, also feel off".

- How interiors are lit: `static-light-field.mjs` holds up to 16 regions of 8 probes with sky light and up to three diffuse bounces, baked by `bin/bake_coastal_static_light.cjs` (about 220 s; 746,286 of 750,000 triangles and about 713 of 800 KB used, so there is almost no room to add cages). Outside a cage a surface takes unoccluded sky. Lamps are analytic and unshadowed (`light-installations.mjs`: at most 18 lines and 10 points per receiver; "upper" and "architecture" are full), on schedules that are mostly a multiple of darkness, so by day nearly every lamp is off. Exposure adapts up to 1.8 times (`interior-exposure.mjs`). The design record is `docs/static-light-field.md`; rejected cage trials are in `artwork/coastal-home/reviews/interior-lighting-2026-10-31/README.md`.
- What makes rooms dark by day, in order of suspicion: no bounce from direct sun; cages that do not cover the room; lamps off by day; dark timber.
- The sea pattern, inferred from the code and not yet seen in isolation: `sheer-fabric.mjs` writes an ordered 3 by 3 dither into the sun's shadow map, and `haze.mjs` (`hazeShadow`) samples that map with a hard step in a pass at a half to a quarter of the resolution, nearest-filtered and jittered per pixel, with nothing to resolve it over time. Isolate with `?light-air=0`, `?haze=0` and `?sheer=coverage`.

### W7. Where full screen takes you

"does it really make sense that we click full screen and arrive at the entranac,e why not show what sirui is doing, the most killer shot view of that time of the day".

- Today full screen does not move the camera (`world-fullscreen.mjs` `enter()`, `fullscreenChanged` in the controller). A first visit is sent to the entrance by `wantsFirstArrival()` and `showFirstArrival()` (`config.entrance.firstVisit`, the `coastal-home-first-arrival` key in local storage, `arrival-view.mjs`).
- What to build from: `routine.mjs` `resolveRoutine(config, date, preview)` and `routineRoom()` say where Sirui is at any minute; the "Back to Sirui" handler shows how to go there; the film already has a composed shot for most hours (`visitor-rail-shots.mjs` `visitorRailShots()`, for example training at minute 998, breakfast at 486, the desk at 736, the onsen at 1,295); rooms and walk places carry cameras in the manifest.

### W8. The menu and the buttons

![The Find your way menu](images/walkthrough-2026-12-06/08-find-your-way-menu.webp)
![The Back, Walk and Jump buttons](images/walkthrough-2026-12-06/09-walk-buttons.webp)

"nvaition manual can be imrpoved. silarly for other button."

- Markup: `_includes/home/world_controls.liquid` (the immersive bar with exit, walk, jump, dive, lift and ladder; the status; `details.home-world-places` "Find your way"; the lab panel). Script: the controller builds the room buttons and handles their clicks, `syncVisitorNavigation()`, `world-fullscreen.mjs`, `visitor-rail-ui.mjs`. Styles: `_sass/_coastal-home.scss` (`.home-world-places`, `.home-world-immersive-bar`, `.home-world-exit`, `.home-world-walk`) and `_sass/_coastal-media.scss`. `navigation.mjs` is Sirui's own walking paths, not interface.
- Found while looking: in the homepage card the status line wraps to six lines ("Watching / the / Pacific / 3:40 / pm · La / Jolla") because its column is squeezed by the buttons beside it.

### W9. A cue while the look changes

"also when trransiton, could be sublt loading, like when from differnt renderiung style".

- The look buttons are `[data-world-drawing]`; the handler is in the controller (`chooseDrawing`, `showLook`); `print-look.mjs` `setLook` builds a look's passes the first time it draws; `paint-strokes.mjs` scatters its strokes on the CPU, in one task when the scene is still. Nothing marks the change today: the picture cuts.

### W10 to W13. The tea garden, swimming, the speakeasy, the onsen

![The onsen on its open mezzanine](images/walkthrough-2026-12-06/04-onsen-open-mezzanine.webp)

"tea garden can also be further better design to be more zen and better and carefully decorated. and the current swming experience suck and the alchol bar/ speakeays can be imrpoved a lto and the hot spa room deosn't feel like it can actually do hotspa since it is not enclused, who do you heat the space up, i mean, it can be wooden and more glass on other side to expose the view, but physcially you got to heat up teh space".

- **Tea garden (W10).** A sunken court about a metre below the terrace (floor `core_tea_garden_floor`, x −8.35 to −5.28, z 3.40 to 6.29), reached as the walk place `tea-garden`. Its furniture is `kitchen_garden__*` inside `room-kitchen.glb`: travertine deck, oak, a futon, a honey-ash tea table, a paper lantern, ferns, a celadon basin. Scripts: `bin/coastal_sunken_tea.py` `fit_sunken_tea()`, `bin/coastal_tea_landings.py`, `bin/fit_coastal_tea_planting_stone.py`, `bin/coastal_garden_refuge.py` (the lantern), `bin/coastal_breakfast_garden.py`. It is not the hinterland's creek and koi pond (`bin/coastal_water_garden.py`).
- **Swimming (W11).** The pool is `bin/coastal_estate_outdoors.py` `build_pool()` (`manifest.infinityPool`: 10.8 by 4.75 m, 1.35 m deep, zones for swimming, a sun shelf, entry and sitting). In the browser: `infinity-pool.mjs`, `pool-geometry.mjs`, `pool-stroke.mjs`, `pool-activity.mjs`, `pool-splash.mjs`, `pool-impact.mjs`; the sea is `pacific-diving.mjs`, `pacific-underwater.mjs` and `environment.mjs` `updateUnderwater`; the walker's side is in `walk-controls.mjs`. Underwater the visitor's body is hidden and there are no strokes: you glide as a camera.
- **Speakeasy (W12).** Destination `speakeasy`, under the study. Scripts: `bin/coastal_listening_bar.py` and `coastal_listening_{joinery,finishes,loggia,roundel,settee,materials}.py`, `coastal_supper_gallery.py`, `coastal_cliff_lift.py`. Shell `core_speakeasy_*`; furniture in `detail-listening-bar.glb`. Lamps on the "listening" schedule (0.34 plus 0.57 times darkness). See also item 4 below.
- **Onsen (W13).** The tub stands raised on the open upper floor (`onsen_water` x 2.31 to 4.03, y 3.0, z 10.32 to 12.04), fenced only by cedar blades (`onsen_privacy`), the room screens and a noren (`bin/coastal_onsen_noren.py`), under a light well (`bin/coastal_lightwell.py`). A hot bath in an open mezzanine would lose its heat to the whole house. In the browser: `onsen-water.mjs`, `onsen-noren.mjs`, `steam-volume.mjs`.

### W14. The gym screen

![The gym panel](images/walkthrough-2026-12-06/10-gym-panel.webp)
![The gym screen in Brushwork](images/walkthrough-2026-12-06/11-gym-screen-in-brushwork.webp)

"teh gym screen interface should be simplied since the data update is not so frequent as i have to give you screenshot and screen look a bit off in differnt render style".

- The numbers are in the manifest's `training` key and change only when he sends a screenshot of his training app. The panel is `gym-dashboard.mjs` `createGymDashboard`, styled in `_sass/_home.scss`; the wall screen is a canvas drawn by `drawTrainingScreen` and hung by `gym-props.mjs` `createTrainingScreen`. No drawn look treats the screen specially, so it stays a dark photographic dashboard with tiny text inside a drawing.
- The brief: keep what stays true for weeks, state the rest as dated fact or drop it; a wall screen that reads from across the room; one rendering of it per look.

### W15. The far view, and detail that pops in

![The far view](images/walkthrough-2026-12-06/12-far-view-slab.webp)

"quality like this can be further imrpoved, and mayhbe for 3d, we could also have progressively laoding, so there is not jarring suddenly filing of detials?"

- Loading order (`initialize` in the controller): the manifest, the shell and the coast, every room and the avatar, the first frame; then detail files by nearness (`approachDetail`), and `loadCoast`, `revealCoast`, `attachFlora`, `attachHinterland`, which all switch `visible` on with no fade. `test/coastal-stream-reveal.test.mjs` reads those functions' source.
- The flat block of land is `coast()` in `bin/coastal_section.py` (`core_carved_mainland`, `coast_continuous_cliff_foundation`; x −36 to 76, bottom at −8.4). The land beyond is `hinterland.glb` (`bin/coastal_hinterland.py`, 1.4 km across), which only streams on the first outside or overview visit; the screenshot was probably taken before it arrived. Beyond that `far-field.mjs` ray-marches a 32 km map at 320 texels, which may be the flat brown triangle (not checked). `camera.mjs` `farView()` sets fog and the far plane (300 to 440 m).

### W16. Hard colour edges on the pages in the drawn looks: done

![The research panel against the look's paper](images/walkthrough-2026-12-06/13-research-panel-against-look-paper.webp)
![The top band of the footer coast](images/walkthrough-2026-12-06/14-footer-coast-top-band.webp)

"wow, this sharp color transition is also super ugly"; "IN CERTAIN style, there is too sharp of a transition".

- Cause: the drawn looks retint the page and its containers (`_sass/_coastal-media.scss`, the `html[data-art-style]:not(realistic)` block) but cards, the research sketch's own painted ground and the footer shore's sky kept the hour's white, or blue-grey at night.
- Fixed in `1d34b5715`: cards and raised surfaces mix from the look's sheet; `assets/js/research-motion.js` resolves `var()` and `color-mix()` values through the page before painting, as does `assets/js/footer-coast/scene.mjs`; the shore's top third fades into the paper (`_sass/_footer-coast.scss`), which also covers the still poster's baked sky; the shore follows a look changed on an open page. Checked in six looks at 3:40 pm and 9:30 pm, still and animated, on eight routes.
- Left for a decision: project images sit on white frames that glare in the dark theme and on tinted looks, photoreal included (`_components.scss` project card media and `.project-case-media`, `_glass.scss`, `_revamp-device.scss`); tinting the frames would leave the figures' own white backgrounds floating. In light mode cards are now close to the paper and are set apart mostly by border and shadow; the mix strengths (82% by day, 56% at night) are a first choice.

### W17 and W18. The mug and the spill

"coffee mug illsutreation look off, can be imrpoved"; "the coffee spill physcial of both fluid interaction on the table and other paperly material could be more realisitic, and maybe extra fluid un over the table and drip etc."

- The desk is `assets/js/home-desk/`: `desk.mjs` (the stage and its two views), `mug.mjs` (the drawn mug, the pour, the puddle as a field of blobs drawn by a shader, the dry ring), `mug-physics.mjs` (how much a tilted mug holds, slosh), with sounds in `assets/js/sound/gesture-foley.mjs` and tests in `test/home-desk-mug.test.mjs`.
- Known weak points: at rest the mug is seen from straight above, so it is a circle with a handle and its face cannot be read; the coffee's surface is flat colour; the puddle ignores the paper slips (coffee should soak into paper with a feathered edge and stay beaded on the desk); nothing reaches the desk's edge.

### Before changing the house's geometry

The house is `artwork/coastal-home/coastal-home.blend`, edited by about a hundred scripts in `bin/` that each pin the hash of the file they expect. `bin/build_coastal_home.py` from scratch would not reproduce it and `bin/refresh_coastal_gym.py` is stale: never run either. Write a new pinned script against the current file. The worked example is "Reproduce" in `artwork/coastal-home/reviews/garden-refuge-2026-11-13/README.md`:

1. Run the new script with Blender 4.5 against the `.blend`.
2. `bin/bake_coastal_light.py` for the changed prefixes (ambient occlusion and bounce into vertex colour).
3. Export the changed GLB with `bin/optimize_coastal_exports.py --only=<name> --active-geology-ao` through `bin/coastal_geology_export_custody.py`; if shell or detail objects changed, re-pack with `bin/pack_coastal_streamed_models.py` and `bin/update_coastal_streamed_manifest.py`.
4. `bin/build_coastal_perch_support.py` (a test pins the `.blend` hash).
5. The overlap audits, native and delivered, then `bin/summarize_coastal_overlaps.py` with `--before=`.
6. The static light bake and the loading sketch check against a running preview.
7. All three test suites.

Limits a redesign has to respect: the stair route has 61 stations, a 2.2 m width, a 0.28 m going and headroom of 2.05 m or more in `test/coastal-interior.test.mjs`; Sirui and the other figures walk `navigation.stairs` through the upper link and the first flight to the foyer; walking colliders are derived in the browser from the delivered meshes (`colliders.mjs`: body radius 0.24 m, height 1.75 m, step 0.46 m), and decoration that should not block needs `walk: "through"` in its extras; the camera's collision grid lives in the manifest and has to be regenerated; the first scene must stay under 4 MiB (`test/test_coastal_assets.py`); the static light bake is within half a percent of its triangle ceiling.

## December 7: the homepage desk, second pass

Sirui looked at the December 6 desk and asked for a different order of events. His words, with two screenshots (the open desk with a small player card in the corner of a wide, empty mat; the closed hero with the mug seen from above sitting over the end of the "Design loop" slip):

> also, coffee mug moving and clcik on vinyl sounds is anoying, plz make sure the sound and musci design is great, and itertaively imrpove. also, feel like on lcick on vynl shopuld also play the music instead of haivng to clik album play, also the album ui part can be a bit large, feeel like space wasted there. also, mayhbe on hover, we don't jump to 3d that fast, maybe on hover, first transition into a vynl disk and we can click that is slightly having a 3d feeling? and then, intially, we still just have coffee stain, and only when ppl click vynl disk to start palying we entering 3d, and see the coffee mug? that feel more natural than a weird coffee mug hanging there

### The list

| Item | What he asked                                                                                           | State                                                                                                                                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1   | At rest, only the coffee stain. No mug "hanging there"                                                  | On `main` (`e2283f588`). Still to do: see the hero notes under the builders table                                                                                                                                                           |
| H2   | Hover does not jump to the desk: the portrait first becomes a vinyl disc with a slight feeling of depth | On `main`, same commit: a cross-fade to the record, a lift and a lean of about 6 degrees toward the pointer, a play mark                                                                                                                    |
| H3   | A click on the vinyl plays the music and opens the desk; the mug arrives then                           | On `main`, same commit: the track starts in the click, the desk opens in stages and the mug is set down last                                                                                                                                |
| H4   | The album card is small in a wide empty desk ("space wasted there")                                     | On `main`, same commit: the card is 216 by 189 px at 1440 (was 176 by 147), type 14 to 17 px, transport targets 44 px on the tipped desk. Read as "make it larger"; if he meant it is too large, the size is two or three custom properties |
| H5   | The mug-moving sound and the click on the vinyl are annoying                                            | Done on `main`: the opener and the album controls are silent, the mug's set-down is low and soft, the press is quieter. Needs his ear on `/sound-lab/`                                                                                      |
| H6   | "make sure the sound and musci design is great, and itertaively imrpove"                                | First pass done on `main`: five rules, every sound measured, a hidden page to listen on (`/sound-lab/`). The music itself still needs his ear                                                                                               |

### The design: three beats

The hero tells one small story, and each beat adds one thing. Nothing from a later beat shows early.

- **Beat 0, at rest.** The portrait, the two slips, and a dried coffee ring where the mug will later stand. No mug, no mug button, and nothing fetched for the desk.
- **Beat 1, hover or focus (first tap on a touch screen).** After about 90 ms of intent, the portrait cross-fades into the current record over about 320 ms. Only the disc changes: it lifts a little and leans up to 7 degrees toward the pointer, with a play mark on its label. No console, no tilt, no mug, no sound. It returns to the portrait when the pointer leaves.
- **Beat 2, a click on the disc (Enter or Space; second tap).** In the same gesture the track starts and the desk opens in a staged second: the tilt, the turntable and tone arm, the album card, the slips as paper, and last the mug, set down on its own ring without a sound. A click on the disc then pauses and plays. The desk stays open when the pointer leaves. Escape closes it; a click outside closes it only when nothing is playing. On close the mug lifts away and the stain remains.
- With reduced motion each change is a short cross-fade into the final pose.

Decisions that were mine, not his, so they can be changed without re-asking him: two taps on touch (so a face tapped by accident does not start music); the desk staying open while music plays; the mug arriving last; the play mark on the label.

### Sound: the rules this pass works by

What made the two sounds: a click on the opener played the sitewide press ("latch", three modes up to 1790 Hz, on every button) and then an "open" cue, because the button carries `aria-expanded`, and then the music; the mug played a bright ceramic knock (modes up to 4350 Hz) when lifted and again when set down.

1. The thing that starts music is silent. The music is the answer to the click. (`data-sound="none"` on a control.)
2. A sound belongs to something a visitor can see happen: none for a hover, an arrival or a departure.
3. Contact sounds are felt more than heard: well under the music, short, and dark, with nothing ringing between 2 and 5 kHz.
4. One gesture, one sound.
5. Nothing starts or stops abruptly: records fade in and out.

Nobody building this can hear. So every sound is rendered offline and measured (`bin/render_site_sound.cjs`: peak, level, centroid, energy above 2 kHz, decay, attack) before and after, and the pass ends with a hidden page where each sound can be played, old beside new. That page is how "iteratively improve" works: he listens for two minutes and says which are still wrong.

### Where it is

- Briefs, as given to the builders (PC only): `C:/dev/site-takeover-worktrees/tools/notes/hero-flow-brief-20261207.md` and `site-sound-brief-20261207.md`. They hold the acceptance pictures and numbers.
- Branch order at the merge: `work/mug-spill-20261206` (the spill, W17 and W18), then `work/hero-flow-20261207` (cut from it), then `work/site-sound-20261207` (cut from `main`; it meets the hero branch only through `data-sound="none"`).
- Not started: an ear check of the four recordings and the five page soundtracks (item 8 below); a needle-touch texture under the first second of a record, as an option on the listening page; the dried ring of a spill staying on the flat page for the rest of a visit.

### Where it stands (December 7, late morning)

**Resumed at 1:40 pm on December 7.** The morning's stop (about 9 am, at the usage limit) is over and all eight builders were resumed where they stood: Duh round two (`work/duh-limbs-20261207`, handed back at about 2:15 pm and waiting for review), spill round six (`work/mug-spill-20261207c`, which also holds round five; round five is deliberately not on `main` because its window reflection reads as a pasted grid), Graphite noir (`work/look-graphite-20261207`), Afterglow heat (`work/afterglow-heat-20261207`), the stair hall (`work/stair-hall-20261207b`), full screen (`work/fullscreen-shot-20261207`), the check triage (`work/ci-triage-20261207`), the sea front massings (`work/sea-front-20261207`). Briefs written and not started: `menu-map-brief-20261207.md` (W8) and `twilight-brief-20261207.md` (move J). Since the restart, on `main`: the mug is a little shark whose face is only underneath (M1 below), and the CV lists CHI 2027 reviewing. Still owed: the code activity refresh, and the audit numbers for the design study.

The 3 AM stop is over. `main` was re-baked and pushed as `34ececbc7` (the walk and look loading cues, the three speed changes, the gym screen, the look inks, the design fixes, the page audit tool), and the temporary branch `pc-wip-20261207` is deleted. The sound pass (H5, H6) is merged on `main` after it and goes out with the next push.

A lesson for whoever coordinates next: `main` was rebased onto the remote while worker branches were still based on its old commits, so their merges now show conflicts in files they never touched. For those branches, take `git diff <their base>..<their tip>` and apply it to `main`, or keep `main`'s copy of every file the branch did not change. Push `main` before cutting worker branches from it.

Builders running, each with a written brief under `C:/dev/site-takeover-worktrees/tools/notes/` (PC only):

| Branch                          | Brief                                  | Doing                                                                                                                                                           |
| ------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `work/hero-flow-20261207`       | `hero-flow-brief-20261207.md`          | H1 to H4: merged on `main` as `e2283f588`                                                                                                                       |
| `work/mug-form-20261207`        | `mug-form-brief-20261207.md`           | M1: merged on `main` as `d91d0fbfd` with spill round four                                                                                                       |
| `work/mug-spill-20261206`       | `spill-physics-brief-20261207.md`      | M2: round five, the liquid drawn as a surface (depth, reflection, a clean edge), paper that reads at page size, one ribbon of a stream                          |
| `work/duh-limbs-20261207`       | `duh-limbs-brief-20261207.md`          | D1 to D5: round two (night limbs, the sitting pose, a breath while still, the browser suite)                                                                    |
| `work/look-doorway-20261207`    | `look-doorway-brief-20261207.md`       | P1 to P3 and L9: merged on `main` as `9cfeaf7c7`                                                                                                                |
| `work/look-graphite-20261207`   | `look-graphite-brief-20261207.md`      | L2 and the start of L7: Graphite noir as a whole page world, no colour anywhere, drawn controls, and the pattern for the other looks                            |
| `work/afterglow-heat-20261207`  | `afterglow-heat-brief-20261207.md`     | L6: heat in the thermal look that spreads from many sources, lingers, and is shown on a span that follows the view                                              |
| `work/stair-hall-20261207b`     | `stair-hall-install-brief-20261207.md` | W3 to W5: why the hall is dark, a slot of sky over the planted wall, a larger well over the maple, one sloped kerb, the bar; then the install through the chain |
| `work/fullscreen-shot-20261207` | `fullscreen-shot-brief-20261207.md`    | W7: the house opens on Sirui for everyone, and full screen travels to a composed shot of the hour, wide and tall                                                |
| `work/ci-triage-20261207`       | `ci-triage-brief-20261207.md`          | The 16 failed jobs of the first true 3D run on GitHub: which side is wrong in each, the fix, and the failures hidden behind the first in every shard            |

The hero flow after its merge, for whoever improves it next (the builder named most of these itself): the album card truncates "Inspired by Yellow Submarine" earlier than before because the cover grew, so give the source its own full line; at 390 px the mug stands over the end of the "Research question" slip; the companion crowds the card at 1440; at 160 ms into the close the portrait already shows over the turntable; the old record is not faded when another is chosen while one plays (it needs a gain ramp in the sound module); the mug click area is four numbers in `assets/js/home-desk/desk.mjs` (`HIT`) and should be tied to the mug form; the dried ring of a spill is not kept after the desk closes. Needs his eye and ear: whether the lean feels calm, the mug set down and lifted away, and that a first click plays in Safari on a phone.

The panel after its merge: in the 3D card at 1440 the Full screen button wraps to a line of its own when the worst case of buttons shows (the menu brief moves it onto the status line); the Style header repeats the chosen name beside the selected tile.

A finding about the checks, the same morning: every 3D shard of the "Visual checkpoints" workflow had been stopping at its first step since November 22, because a homepage test added on November 21 was never put in a shard and the gym screen test was renamed on December 6 (`test/visual/scene-groups.json`). So the 3D checks have not really run on GitHub for two weeks. The list is fixed (`50d6a67a5`); the run after that push is the first real one, and whatever it reports is two weeks of drift to sort through, not one change. When a test in `test/visual/` is added or renamed, run `node bin/run_visual_scene_group.cjs scene-gym --project all --verify-only` before pushing.

That first real run (on `1bb3035b2`) failed 16 of 46 jobs, each at its first failure, with seven distinct causes: the hero record test (three different assertions by viewport: rewritten since by the hero flow); two canvases inside the scene since the look dissolve was added, which trips every test that asks for "the canvas"; a test that clicks the next-record button, now hidden at rest; the look test expecting no stored look after choosing Photoreal; the pool visit on the phone never leaving the water; a door list that predates the tea garden windows; and the research field mounting before it is scrolled to at 1440. The logs are kept on the PC (`tools/notes/ci-20261207/`) and `work/ci-triage-20261207` is sorting them, test or site, one by one. Until it is merged, a red visual run is expected and says nothing about the commit it ran on.

The stair hall (W3 to W5) is running again as `work/stair-hall-20261207b`, cut from `main` with the finished script cherry-picked. The old branch `work/stair-hall-20261207` holds the same script and can go once the new one is merged. The hall was nearly black in the daylight study and its bed edges made a sawtooth against the rill; the brief asks for the cause of the dark first, then a long slot of sky over the garden wall, a larger light well over the maple at the landing, and one continuous sloped kerb. It is move A of M3 below.

## December 7: the mug, the spill and the architecture

About 3 AM Sirui sent two photos of the real mug on his desk and asked for three things. His words are in [the takeover notes](november-2026-takeover.md) under "December 7, about 3 AM".

| Item | What he asked                                                                                                           | State                                                                                                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1   | "cup still look off, both visual and detials, and also shape of cup etc."; then "make it a little shark", "only bottom" | On `main`: his blue mug standing, a little shark underneath when it is picked up. Waiting for his eye                                                  |
| M2   | "the physcial of cofee spill and how fliud is flowing on tbale and also how coffee itneract and difufse in apper"       | Round four is on `main` (`d91d0fbfd`). Round five, how the liquid is drawn, in progress on `work/mug-spill-20261206`                                   |
| M3   | The house and gardens designed further: "both nice comfy, and also experiemntal and avangarde"                          | The critique and the programme are written: [the architecture review](house/architecture-review-2026-12-07.md). Move A (the stair hall) is being built |

### M1. The mug

- **What his photos show.** A squat barrel of a mug, widest at mid-height, with a thick rolled lip, one big ear of a handle, glossy glaze with two soft window reflections, flat decal graphics, an unglazed cream foot ring, and a big open mouth painted on the base. The outline was measured from the front photo and is in the brief as a table (radius by height, handle reach, lip and foot). Today's model is a ball with a small ring for a handle and two small white eyes.
- **Which face, decided by him on December 7.** His mug is a shop-bought character mug (Disney's Stitch). The site is public, so the drawn mug takes everything that makes it that object and carries an original face: a film company's character is not redrawn on his site (that part is my decision, and he was told). A harbour seal pup was drawn first and went live; he read it as a dog: "also i don't like it being dog, if stichewr doesn't work, make it a little shark". The first shark had a face on the front of the mug and a mouth on its base; his answer: "shark face should not be both in front and bottom, only bottom". So the mug standing on the desk is a plain blue mug, and the shark is all underneath. The base keeps the joke he asked for from the start, "a big mouth at the bottom of the cup".
- **The photos stay on the PC** (`C:/dev/site-takeover-worktrees/tools/notes/mug-reference/`). They are not in the repository.
- **After two rounds (December 7, on `main` since `d91d0fbfd`).** The outline now follows the measured profile within 0.4 percent of the widest radius at ten of eleven heights, with a rolled lip, a bare cream foot ring and the base set back inside it. The handle is one sturdy loop of nearly round section, about a tenth of the body width, with short fillets at both joins. The glaze is one even blue with a warm bounce from the desk, and two broad window panes sit on the upper shoulder clear of the eyes. Three faces are drawn (seal pup, Duh, leopard shark pup), each with its own mouth on the base; the constant `FACE` in `assets/js/home-desk/mug.mjs` picks one and the default is the seal, which reads best at 116 px. The coffee is held by the real inside wall, so the barrel starts to pour later than the old cup did. Pictures on the PC: `tools/out/mug-form/` (`best_front_compare.png`, `turnaround_*.png`, `handle.png`, `page_size.png`, `three_faces_r1.png`).
- **Still weak after two rounds.** From the front the window panes are short, because one placement has to serve both the front view and the desk camera; each view could have its own pane height. The mug is 22,000 triangles against 9,000 before and costs about half a millisecond more a frame at rest: measure again on a quiet machine and on a phone. Duh as a face reads as a dark hole at page size and would need a pale ground. The watcher that follows the hour is not disconnected when the mug is disposed, only at the next change of hour.
- **The shark, underneath only (December 7, afternoon).** Standing, nothing is painted where the desk camera can see. Picked up, the foot is the shark looking at the visitor: the base inside the foot ring is the open mouth (pointed teeth along the top and the bottom, a tongue), two small eyes sit on the blue just above the ring, and the white of the jaw wraps the foot from the cheeks round the back. The lifted pose now tips straight back (`TURN.show` is 0, it was 20 degrees), so the face is upright. The seal and the Duh face were removed from the code; they are in the history at `d91d0fbfd`. Checked on a fresh build with the page's own camera at noon and evening, standing, pouring and showing; pictures on the PC in `tools/out/mug-shark/` (`u2_seq.png`, `page/u_sheet.png`, `page/v_sheet.png`).
- **Still weak in the shark.** While it pours, the mug is seen upside down from behind and the white of the jaw is a pale band at its foot, which says little. The eyes are plain dots with one glint. The mouth does not move. At evening the white of the jaw goes grey. The face is the same in every look.
- **Where a better model should look.** The camera first: the mug's camera follows the desk's tilt, and on the page that is about 65 degrees above the horizon at 1440 px and about 69 on a phone, not the 56 in `OPEN_ELEVATION` (the harness default). At 65 degrees the front of the mug is hidden below about 0.44 of a radius, at the sides below the widest point, and the back entirely; that is the room the underside face has (`EYES`, `FOOT` and the `jaw` curve in `assets/js/home-desk/mug.mjs`). Picked up and empty, the base and the whole front are seen from below, with the front at the top of the picture. While pouring, the back is seen upside down. Details must read at 116 CSS pixels. The mug should be restyled for each look later (`INK` palette). A render harness for the mug alone, at any elevation and in any pose, is on the PC at `tools/out/mug-shark/h.cjs`.

### M2. The spill

- **What is wrong in round two** (`tools/out/mug-spill/page-seq.png` on the PC): every edge is fuzzy, when fuzzy belongs only on paper; the pool is matte and one colour; straight bands show through it where the slips' borders are; it spreads as a disc and then a square; nothing different happens on paper; the pour is a twisted rope; the drops are grey dots; at night it is a ghost.
- **The physics the brief aims at.** A puddle about 3 mm deep (so area follows volume); a fast first half second and then a creep; an edge that pins and advances in lobes; on paper, wicking that grows with the square root of time, a pale water front ahead of the brown, and a darker line at the stain's edge; rivulets and hanging drops of about 0.05 to 0.1 mL at the desk's lip; colour by depth, honey when thin and espresso at 3 mm; a coffee ring when it dries. The builder returns one sheet of plots from the simulation so the numbers can be read.
- **After round four (December 7, on `main` since `d91d0fbfd`; files `assets/js/home-desk/spill.mjs` and `test/home-desk-spill.test.mjs`).** The model is in good shape and its plots can be read (`tools/out/mug-spill/r4-physics.png` on the PC): a puddle 2.3 to 2.5 mm deep, wicking in paper that grows as 1.89 times the square root of time, the pigment front at 0.65 to 0.69 of the water front, drops of 0.079 to 0.102 mL at the lip of the desk, and volume that balances.
- **What still gives it away, and what round five is for** (brief on the PC: `tools/notes/spill-round5-brief-20261207.md`). The liquid is drawn as a flat, nearly black shape with a brown halo, when coffee on varnish is a lens: dark where deep, honey at the thin edge, a fine hard contact line, a bright line just inside it, and the room reflected across it. The outline is an ink blot of small scallops; a real one has a few broad fronts and leans downhill. Nothing can be seen happening on the paper slips at page size. The first instant of the stream is a kinked worm. By night it is a smudge, when a pool at night is mostly reflection. On a throttled machine a frame costs 6 to 13 ms, most of it the mug.
- **Where a better model should look.** Paper cockling; liquid creeping under a slip; the mug dragged through the pool; the stain staying on the flat page for the rest of a visit; a version of the liquid for each look.

### M3. The architecture and the gardens

The house was looked at as a whole on December 7 (forty-six views: from the sea, from above and from the land at three hours, every destination, every room by day and night) and the critique is written: [the architecture review](house/architecture-review-2026-12-07.md). Read it before designing anything for the house. In short:

- **What works:** the idea of a house cut into a west-facing cliff; the rooms people sit in (the kitchen nook, the sofa pit round the fire, the library, the bathrooms); the listening bar; the cedar tub on its ledge.
- **What does not:** from the sea it is an assembly in five material languages with no line that holds it; the cut in the cliff looks like a cut in a model; there is no arrival and the clifftop is a blank; the workout lawn and the tea garden are not yet gardens; the house does not glow at dusk or at night; everything behind the glass front is dim by day.
- **The idea to hold the rest:** the cliff is the house, and light and water are its architecture. A line of water from the door to the sea, a line of light that tells the hour, one family of materials (sandstone, cedar, dark bronze, glass).
- **The programme** is eleven moves, A to K, in the review. Geometry moves are built one at a time (the house file is edited by scripts that each pin the hash of the last), each from a drawing he can see first. Move A, the canyon stair (W3 to W5), is being built. The moves that touch no geometry can run beside it: one bounce of sun in the baked light (C), dusk and night lighting outside (J), the far land and the soft arrival of detail (K).
- **Before B, D or F:** the light bake has about 3,700 triangles to spare and the first scene about 20 KB, so room has to be made first. That is a job of its own: measure what the bake spends its triangles on.

- **Move D is briefed** (`sea-front-massing-brief-20261207.md` on the PC): three massings of the sea front drawn in Blender over the real house, never saved into it, for him to choose from, as the speakeasy was decided in November. The stratum (one level brow of rock with a cedar soffit, all glass in its shade), the lantern row (each room a deep cedar bay pushed out of rough rock), the wing (one thin roof plane with a slot of sky behind it, so a line of sun crosses the back wall like a sundial). It starts when the PC has room: on December 7 at 9 am seven builders had the processor at 82 percent and the graphics card at 96.
- **Move J has evidence**: a series from the sea across sunset and sunrise is in the review. The cliff goes a flat orange-red before sunset, the picture collapses to dark maroon nine minutes after it, then brightens and reddens again before going blue-black, and dawn is a muddy brown. Twilight is the hour a house like this is photographed, and W7 wants the best shot of every hour, so this comes before the outside lamps.

## December 7: every look a whole world

About 3:35 AM he dictated a long note with eleven images, and at 6:30 AM added one line. His words are in [the takeover notes](november-2026-takeover.md). What he wants in general is in [what-sirui-wants.md](what-sirui-wants.md), written the same morning because he asked for a record that later models can critique against. The contract for the looks is [look-worlds.md](look-worlds.md): read it before touching a look.

| Item | What he asked                                                                                                            | State                                                                                                                                                                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1   | "record my design rationale, what is my kind of desire and request and want and need"                                    | Done: `docs/what-sirui-wants.md`. Keep adding to it                                                                                                                                                                                                              |
| L1   | Each look pushed "to its edge", the whole site changing with it                                                          | The contract is written (`docs/look-worlds.md`). Building has begun at the edges (L9, P3, D5)                                                                                                                                                                    |
| L2   | Graphite noir: "only black and white with like shade of gray" everywhere, a "pencil pen drawing" with "gradient of gray" | In progress, `work/look-graphite-20261207`. Today the paper is warm and the orange mark stays orange                                                                                                                                                             |
| L3   | Cosmic cel "more like Spider-Verse like", "expressive"                                                                   | Not started. Renamed Halftone in the contract                                                                                                                                                                                                                    |
| L4   | "Field Note actually, I'm not sure what is that style"; the screen-print posters as the illustration style               | Not started. Field notes becomes Silkscreen in the contract                                                                                                                                                                                                      |
| L5   | Brushwork: "some details can still be improved, like the light, shadow"                                                  | Not started                                                                                                                                                                                                                                                      |
| L6   | Thermal: "lighting induce heat residue upon the heat source", not "single heat source"                                   | In progress, `work/afterglow-heat-20261207`. Renamed Afterglow in the contract                                                                                                                                                                                   |
| L7   | "pick distinct fitting font, and ui ux elemtns design fro each theme"                                                    | Controls begin with Graphite noir (in progress). Fonts need his yes to download                                                                                                                                                                                  |
| L8   | "smoptth when tranisiton"                                                                                                | Partly: the page now cross-fades once on a look change (`9cfeaf7c7`) and the 3D home dissolves a second or two later (W9). Still two fades one after the other: make them one                                                                                    |
| L9   | "the transition between the 3D scene and the rest of the page can be a bit less sharp"                                   | Partly (`9cfeaf7c7`): no side of the card is cut straight and no corner bitten. What still reads as sharp is a pale drawing on a dark page at night (Graphite noir in the evening): that needs each look to draw its night on the page ground, not a softer edge |
| L10  | Rendering details that are "a lazy layer of graphics"                                                                    | Open. Each look's 3D section in the contract lists what is weak                                                                                                                                                                                                  |
| L11  | "give some good names"                                                                                                   | Proposed in the contract (Photoreal, Halftone, Silkscreen, Graphite noir, Brushwork, Afterglow). Not applied until he has seen them                                                                                                                              |
| P1   | "the volume thing ... doesn't really like show different level of volume from 0 to 100%"                                 | Done on `main` (`9cfeaf7c7`): a waveform filled to the level, a slim handle, a live number, "Off" at zero                                                                                                                                                        |
| P2   | The 3D card's status words "got squished"                                                                                | Done on `main`, same commit: the status keeps two lines and the buttons wrap first                                                                                                                                                                               |
| P3   | (mine) The Style chooser shows one picture and a lens; a visitor cannot see that there are six looks or their names      | Done on `main`, same commit: six named pictures in two rows, a radio group                                                                                                                                                                                       |
| D1   | Duh hangs "if i put it where there is good elelmtn to hang from, like top of page or cettain boxy element"               | Round one built and reviewed from its pictures (it hangs, sits, toddles with planted feet, falls with its arms up). Round two running on `work/duh-limbs-20261207`: night limbs, the sitting pose, a breath while still, browser tests                           |
| D2   | "tiny leg to walk and woibby aorund like a baby, when it is not roling aorund"                                           | Round one built and reviewed from its pictures (it hangs, sits, toddles with planted feet, falls with its arms up). Round two running on `work/duh-limbs-20261207`: night limbs, the sitting pose, a breath while still, browser tests                           |
| D3   | "adding arm and leg"                                                                                                     | Round one built and reviewed from its pictures (it hangs, sits, toddles with planted feet, falls with its arms up). Round two running on `work/duh-limbs-20261207`: night limbs, the sitting pose, a breath while still, browser tests                           |
| D4   | "the little dot motion"                                                                                                  | Round one built and reviewed from its pictures (it hangs, sits, toddles with planted feet, falls with its arms up). Round two running on `work/duh-limbs-20261207`: night limbs, the sitting pose, a breath while still, browser tests                           |
| D5   | Duh "should also be black and white" in Graphite noir, and belong to each look                                           | Graphite by day and chalk by night are drawn (round one, same branch; no colour in any Duh pixel). The other looks follow with each look builder                                                                                                                 |
| X1   | "the performance and the loading should also be there, and also maybe progressive loading"                               | Standing. Each look's cost is measured when it is built; W2 and W15 are the open speed items                                                                                                                                                                     |

### What was seen in the six looks that morning

Captures of the home page with the 3D card in each look, by day and at 9:30 pm, are on the PC in `C:/dev/site-takeover-worktrees/tools/out/looks-20261207/` (`sheet_lounge_day.png`, `sheet_whole_day.png`, `sheet_lounge_night.png`, `sheet_whole_night_ui.png`). What they show:

- The page hardly changes between looks: a paper tint, a heading face from the visitor's own system fonts, and (since December 7) the buttons' ink. He is right that they are not distinct.
- Graphite noir is not black and white: the paper is warm and the orange dot is orange.
- Cosmic cel is a mild flat cartoon. Nothing in it is dots, hatch or misprint.
- Field notes is the same picture with the colour turned down.
- Brushwork is the one with a manner of its own; by night it is lovely, and by day the whole home goes one orange-brown.
- Thermal is a violet house with three or four bright things in it. Nothing near them is warm.
- Duh is the same dark blob in every look.
- The status row under the card wraps into a narrow column in every look and collapses in Thermal.
- The card's edge is an 8 px feather.

### The order of work

1. The doorway (chooser, volume, status row, edge) and Duh: running.
2. Graphite noir as the first whole world, because his rule for it is the clearest and can be measured: the greyscale law, the paper, drawn controls, the picture edge, motion, and the look tokens the other looks will reuse.
3. Afterglow's heat field in the 3D home.
4. Fonts, once he says yes: specimen sheets of the real headline in each candidate face, then one face per look.
5. Silkscreen, Halftone and Brushwork as page worlds, one builder each, then their 3D shaders.
6. The new names, when he has seen them.

## December 6, 2026 hand-over: homepage desk, glass panel, Style strip (Claude, PC)

Sirui asked for these on December 6. All of it is on `main`; the usage limit ended the session before the full checks, so read "Not yet checked" before trusting it.

Done and seen rendered on desktop as a visitor:

- Selected publications: calmer text hierarchy, and an "All publications" link beside the heading.
- The time, style and sound panel is a glass popover. The Volume rail is the piece's waveform in the panel ink. The eight record sleeves were redrawn.
- The Style strip is now six GPU stills of the real house, one per look (`assets/img/media-controls/looks/`, made by `node bin/capture_style_strip.cjs` against a served site). The hand-drawn vector strip is gone from `assets/js/coastal-control-art.mjs`, which keeps only the waveforms.
- Opening the record player tips the hero into a desk: turntable with the record on its platter, the player card, the slips as paper, and a 3D mug (`assets/js/home-desk/`, `_sass/_home-desk.scss`). Click the mug and it pours what the hour has left in it (full in the morning, dregs by evening), the coffee pools as a puddle that dries to a ring, and the mug turns its toothed mouth, on its base, to the visitor. An emptied mug refills after 45 seconds at rest.
- The mug is an original design (round blue mug, two eyes, a mouth underneath). It is not a likeness of the Disney character; the repository does not copy characters.
- New sounds in `assets/js/sound/gesture-foley.mjs`: a ceramic tick and knock for the mug, and a synthesized pour and drip for the coffee.

Not yet checked (next agent, either machine):

1. Run the desk and record tests after the mug rework: `npx playwright test --config test/visual/public.config.js desk-scene.spec.js --project=desktop-1440 --grep "home desk|record physics"`. The "desk-mug-held" capture is taken mid-transition and should wait for the tilt to settle.
2. Look at the desk on a phone, in the dark theme and with reduced motion. They were checked before the spill rework, not after.
3. Listen to the new sounds in a real browser. Nothing has heard them yet, and the liquid foley has no unit test.
4. Look at all six Style stills in the open panel, the pale Graphite noir one especially, in light and dark.
5. Interaction, theme and sound Playwright tests have not been re-run since `assets/js/home.js`, `assets/js/theme.js` and the foley changed.
6. The music itself is untouched. Sirui asked to improve audio and music for the page; only interaction sounds were added.
7. Visual checkpoints CI has been red since November 22. The cause has not been investigated.

## What remains

**November 21, after walking the house.** The site starts in its regular palette with music paused. Open the day button to see the photoreal coast and five drawn worlds. A first touch can sound even while the record stays stopped. Turn off **Interaction sounds** to keep gestures silent. The portrait opens its own record player on hover, focus or tap. [Music and sound design](house/world-music.md) · [The controls at screen size](../artwork/concepts/coastal-home/2026-11-21/controls-at-screen-size.webp)

The latest house work follows the route from the glass entrance past the indoor onsen, through the gym threshold, up to supper over the listening bar and down to the beach in the cliff lift. **3D → Rooms → Tea garden** reaches the sunken room beneath the bedroom. Its small side door connects to the library and a separate flight reaches the pool. [Standing-eye comparisons and the design study](../artwork/concepts/coastal-home/2026-11-21/README.md)

| Remaining work                                                                     | What will settle it                                                                                                                                              |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Entrance eave and tea-garden planting](#the-two-gardens-at-blue-hour)             | Compare the folded ash-and-glass canopy, planted beds and warm and cool light from the same standing eyes in daylight and after dusk.                            |
| [Daylight and the speed of the outside view](#15-research-and-speed)               | Seven of 14 water and glass surfaces affect the offshore view. Time the extra refraction pass on the reference RTX PC and check the same surfaces while walking. |
| [Painted on a physical phone](#1-the-painted-world-from-good-to-a-masterpiece)     | Walk through the coast and the night interiors long enough to measure heat and sustained frame rate. The four browser sizes are covered.                         |
| [Visitors returning to the house](#2-learn-from-visitors-then-fix-what-loses-them) | Read the first two weeks on December 1 and four weeks on December 15 and compare 3D entry, room choice and direct arrivals at DesignWeaver.                      |
| [Retire archived worktrees on the old PC](#16-housekeeping)                        | On the desktop, compare each remaining checkout with its private archived patch before removing it. The laptop triage is complete.                               |

Sirui’s next listen will guide the phrasing of the original recordings. Each item below keeps its checkboxes, evidence and any hardware or timing dependency.

### The two gardens at blue hour

Sirui found the entrance installation too stark and asked for better planting at both the entrance and the tea room. The first canopy preserved the open sky and carried rain into the rill. Its dark rings dominate the driveway view. The next drawing gives the roof a folded timber edge. Warm light belongs to the treads and the tea service. Cool light falls across foliage, with a clear space to walk between the two. [Current views and design studies](../artwork/concepts/coastal-home/2026-11-21/README.md)

The house film now holds the entrance in view while it prepares the coast. On this Intel Arc laptop the first composed shot appeared after 7.21 and 6.22 seconds in two local cold visits. The preceding code took 16.16 seconds between them. A fresh visit to the published version reached the dawn shot in 7.58 seconds and played all 13 cuts with their sound. [Opening study](film/shot-list.md#waiting-for-the-first-image)

## Open, in priority order

### 1. The painted world, from good to a masterpiece

- **State.** Second pass live: add `?look=paint` to the homepage and switch to 3D. Sirui, November 17: "oil painting style look good enough for me to push, we can keep iterating". GPU cost on the PC: 0.4 to 4.4 ms over the cartoon, 510 to 560 more draw calls.
- **Where it stands.** `docs/images/painted-second-pass-2026-11-17.jpg`, the six views he judges it by: the coast at 3 pm, dusk and 9 pm; the living room at 3 pm and 9 pm; the kitchen nook at 9 pm.
- **References.** Jake Eaton's stroke paintings, https://x.com/jkeatn/status/2119874018706874601 (light as the subject). Blendi's painted game, https://patch.gg/blendi/oil-paint (the colour rule; 1.5 million strokes a frame). rewind's painted walk, https://x.com/rewind02/status/2121991760825995575 (gouache by day, oil at sunset; "judge each frame like a painting, not a game").
- **Analysis.** The backgrounds read as paintings now. What separates them from the references is light and composition, not strokes: every view is lit as the realistic render lights it, so nothing in it is the subject. The land at dusk is one rose, night interiors carry loud streaks, rough rock breaks cast shadows into islands, and plants, the pool and the bath show the coat.
- **Next.**
  - [ ] Check thermal behaviour on a physical phone. The ordinary Rooms menu exposes all five looks on touch. The 390 × 844 Chromium check exercises each style, half-density Painted strokes and both Walk sticks.
  - [x] Compose the six review views around the available light. In the nighttime living room the burning wood draws the eye and the sides of the suspended hood stay cool. The kitchen keeps the paper pendant and dining table as its source. The coast moves from sun on the bluff to a small warm opening against the evening sea. [Six views](../artwork/concepts/coastal-home/2026-11-19/painted-house-six-views-21.webp) · [The hearth before and after](../artwork/concepts/coastal-home/2026-11-19/painted-hearth-lamplight-21.webp).
  - [x] Quiet the strokes of night interiors (November 17: oil is only a little more broken than gouache now).
  - [x] Dusk: warm lit faces against cool turned planes (November 17: the afterglow warms only what looks toward it).
  - [x] Group the cliff facets into larger planes of light and shadow. The paint and underlying coat average the rock's direction over about a metre. All three coast frames show the larger masses. In afternoon sun the upper-right shoulder and the overhang below the pool still break the shadow edge.
  - [x] The pool (November 17): the coat paints its surface as clear water over the floor, tinted by depth, with the sky on it where it is looked along, brushed cells and glints; strokes under it are left to it.
  - [x] The bath (November 17): the onsen's water, painted the same way, holding the room's warm light instead of the sky.
  - [x] Paint the plants. The scatter builds marks on each plant model, repeats them on the planted instances and gives them the same wind response as the leaves. The dusk, afternoon and night frames show how they sit against the cliff. [Painted coast at three hours](../artwork/concepts/coastal-home/2026-11-19/painted-coast-hours-10.webp).
  - [x] Strokes follow curvature (November 17: a rounded made thing is painted around its form where it bends faster than 2.5 radians a metre; boards, walls and posts keep their grain).
  - [x] The day panel offers Photoreal, Cosmic cel, Field notes, Graphite noir, Brushwork and Thermal print on desktop and touch. The earlier print and watercolour experiments remain in the graphics studies.
- Codex directs the look, compares the frames, and handles device scaling and the switch. The laptop supplies repeatable frames. A physical phone supplies the touch and thermal check.
- **Size.** 1.5 to 3 billion tokens; 3 to 5 weeks. **Detail:** brief 1; record entry `painted-strokes`; takeover J10.

### 2. Learn from visitors, then fix what loses them

- **State.** Reading works. Test browsers stopped reporting on November 17. `python bin/site_analytics_report.py` prints the last 28 days against the 28 before, real site only, and writes to a private folder. Click events for the 3D home and the orange have been sent since November 17.
- **His words.** "are you able to track google analytics data for later data-driven self improvement".
- **Analysis** (first read, aggregates only). Before November 17 most recorded users were our own test browsers. Real visitors come mostly on desktop. The homepage and the CV hold attention. The projects, blog and AI index pages are passed through in about fifteen seconds, which is what an index is for: `/projects` as the first page of a visit is among the best engaged. What loses people is arriving straight at a project page, DesignWeaver above all (about a quarter of those visits engage), and visits with no first page recorded, which look automated. The numbers are small (four weeks, a few hundred visitors); treat them as leads. AI assistants, referrals and search bring the most engaged visits. With a few hundred visitors a month, depth beats reach: make each page worth its visit.
- **Next.**
  - [x] Keep the report fresh wherever Sirui works (November 17): any machine refreshes it at the start of a session when it is over a week old (`--if-older-than 7`, in AGENTS.md's checklist).
  - [x] The laptop runs the private visitor report on Thursdays at 9 a.m. The active Codex schedule is “Read Sirui’s weekly visitor report.”
  - Outbound clicks, 90 days: nearly all from the homepage (the lab sites, GitHub, and 22 downloads of the CV PDF counting the CV page). DesignWeaver's Paper, Code and Talk links drew two clicks each, so people who land there mostly leave without taking anything. Leads to test: how fast the cinematic page shows something, whether its first screen says what DesignWeaver is for a newcomer, and whether search and AI-assistant visitors expect the ACM paper.
  - [x] DesignWeaver's first paint, November 17: on a throttled phone its largest paint came at about ten seconds (other pages: about two), because the hero's faint mesh background was a 170 kB image that arrived last, behind fonts and full-size figures loading early further down. The mesh is now 32 kB and the figures below the fold load lazily. Measured on the live site the same night: the largest paint now comes at 2.35 s (from about ten), on the hero figure, level with the other pages. Compare the page's engagement in a few weeks.
  - [x] What someone arriving straight at a project page finds on its first screen (November 17, Claude, on the local build at 1440 by 1000 and 390 by 844). DesignWeaver already leads with Paper (the arXiv PDF), Talk, Code and Slides above its figure, on desktop and phone, so what lost its visitors was most likely the ten-second first paint on phones, fixed the same night. Every one of the 23 project pages leads with its main action before its first section: the paper and BibTeX for the research, "Open", "Try" or "Watch" for the builds, and a reproduction guide. One small trap: DesignWeaver's credits carry a second link named "Paper" (to the Paper Shaders library), so read outbound "Paper" clicks by their address. Compare DesignWeaver's engagement in a few weeks with the 3D events below.
  - [ ] After two to four weeks, read the 3D events: how many enter 3D, which looks and rooms.
  - [x] Count the keys and the sound switch (November 17: V and F as `walk_start` and `scene_fullscreen` with `by: key`; the sound switch as `sound_change`).
- **Fit.** Astra for the pages and the writing; Sol for the schedule. **Machine:** the laptop, with its own key.
- **Size.** 0.3 to 0.6; a week, then ongoing. **Detail:** brief 8.

### 3. The gym, used

- **His words.** "don't waste the area ... a few different boxing bag etc, and a rowing and biking machine facing the ocean so i can do cardio while viewing ocean."
- **As it stands.** `docs/images/sirui-2026-11-16-gym-as-it-stands.png`.
- **Progress, November 19.** From Rooms, visit Gym and choose a training station. The rower and bike face the Pacific. The bags have different suspensions and respond when the hands reach them. The old dining patio is the workout lawn, with a planted watercourse and ocean baths. The six-seat table and grill fit under the study roof. Morning coffee uses the kitchen. In full screen, Rooms → Workout garden takes you to the poolside path. [Built garden and cardio sightline](images/gym-garden-built-2026-11-19.webp). [Indoor stations and fit notes](november-2026-takeover.md#november-19--the-room-in-use).
- **Analysis.** A rack, a platform and a training screen, then dark empty floor. The sea is the reason to train in this room, so the cardio faces it and the bags take the dim side.
- **Next.**
  - [x] Plan on paper (November 17): `docs/house/gym-plan.md`.
  - [x] Sirui, November 18: use "the unused flat space" by the gym too (his words with item 4's). Found in the model the same night: about 5 by 5 m of flat ground at the gym's floor level in front of it, between the infinity pool's end and the rock to the north, ending at the cliff edge above the beach; and a flat rock shelf about 6 m above the gym, for later. Drawn as massing F, `docs/images/gym-garden-massing-f-2026-11-18.webp` (`bin/render_speakeasy_massings.py --options=f-gym-garden-side`): the gym's sea face opens fully onto a lawn, a water wall and planting at the threshold, and a niche carved into the north rock with the hot spa and the cold room side by side, facing the sea. **Found at eye level, November 18** (`docs/images/gym-side-terrace-as-it-stands-2026-11-18.webp`, Eevee with the roof on): the flat ground in front of the gym is not empty; it holds the house's outdoor dining terrace, a timber pergola over an oval table with chairs, a grill island with a hood, pendants, a glass and brass rail, the pool alongside. So Sirui's brief is a swap: the dining and the grill move to the study side (item 4's terrace, massing E), and this ground becomes the workout garden (massing F). **Decided, November 18:** "garden should probably be open": the pergola comes down with the dining set, and the garden is open to the sky; the dining moves to the study side's roofed passage, which needs no pergola. **Dependency found November 19:** the pavilion is also the breakfast pavilion. `coffee-chair.mjs` measures its chair and footrests (`core_estate_pavilion__pale_oak`, `__honey_ash002`, `__linen`, the `core_estate_pavilion_breakfast_footrest_*` pieces) for the morning coffee, `controller.mjs` gives its festoons the `outdoor-pavilion` glow, and the manifest names it. So remove the pavilion in the same build that moves the morning coffee, its chair and its lights to the study side's terrace, or the routine loses its chair. Sketched at eye level the same night (`docs/images/gym-garden-open-sketch-2026-11-18.webp`: the house's `core_estate_pavilion__*` objects hidden, a lawn, planting and a water wall laid in flat colour; Eevee, roof on): from the gym, open lawn to the sky and sea; from the lawn, the gym's arched glass behind the water wall. In section (`docs/images/gym-garden-massing-f-section-2026-11-18.webp`, `--views=section --cut=5.5 --centre=-2`) the garden is a pocket about 5 m deep under a rock overhang, between the gym's glass and the cliff edge: sheltered above, open to the sea, like the study side. Waiting for his eye.
  - [x] **The gym's garden side (Sirui, later on November 18):** outside the gym, an open grass area for yoga or to chill; an outdoor-gym feel that stays elegant and nicely designed, "without being too gym bro"; beyond lifting, boxing, yoga, Pilates, rowing and biking; an easy indoor-outdoor transition with greenery and a waterfall, a Japandi zen garden flowing from the indoor gym to the outdoor workout; and further right, a small niche carved for a hot spa and a cold room "like in fancy mansion", all facing the ocean with a great view. Plan in `docs/house/gym-plan.md`, "Sirui's garden side".
  - [x] **No gaps between the house and the rock, at the gym: fixed November 19.** `core_gym_front_header` (made by `bin/close_coastal_gym_front_to_rock.py`) now closes the 0.16 to 1.07 m slit over the gym's arch up into the rock, exported in the shell (plain export; +67 kB), with its light baked, the perch support regenerated, the overlap audits re-run (the header's 2 cm seat on the frame reviewed as designed; the library roof and yucca follow-up re-measured at 0.2615 m native, 0.234 m delivered, a sampling shift), the static light cache re-baked and the loading sketch matching; Node 1,152 of 1,152 and Python 428 tests pass. The notes below record how it got there. The probe's other flags are closed too: the thin layers over the library's ceiling, the bedroom's vault, the library's back and the bath wing's upper ceiling all lie between y -6.5 and -13 (Blender coordinates), toward the back of rooms carved into the cliff, while those rooms' glass stands at y -0.8 to -3.4; they are voids above ceilings, out of sight from inside (a visitor sees the ceiling's underside) and from outside (inside the cliff). No action.
  - **History of the gym fix** (Sirui, November 18: "make sure there are not weird gap between top of house and rock"). Measured with `bin/probe_coastal_roof_gaps.py`: the gym's front frame (`core_gym_front_frame`) stops 0.19 to 1.05 m under the sandstone (at about x 7 to 11 in Blender coordinates, y -4.5 to -1.5), a slit of sky or shadow above the arched glass; the pergola leaves 1.3 m but goes with the dining set. Close the frame up to the rock (a plaster or stone infill that follows the rock's underside) in the build pass, then run the probe again for zero. The study passage has none. Over the whole house (`-- --whole`, every half metre, counting a gap only where a level ray from inside it runs 6 m free) it also flags thin layers under the rock: 5 cm over the library's ceiling (x -12.5 to -9, y -10 to -9), 3 to 4 cm over the bedroom's vault, 24 to 27 cm at the library's back, 17 cm over the bath wing's upper ceiling. A thin interior layer can fool that test, so look at each from outside before fixing it; the gym frame's slit is the one seen in Sirui's frame.
    - **Do not re-run `bin/refresh_coastal_gym.py` (found November 18).** It is stale: its glass line (`FRONT` in `bin/coastal_gym.py`, y +2.8 to +6.5) no longer matches the house file, where the gym's frame now stands at about y -4.5 to -1.5 (Blender coordinates) after later work moved the house; it would also rebuild the gym's furnishings and the living room, which later scripts refined. A header added inside it on November 18 measured the rock at the mirrored place and was reverted. The fix is that standalone script, written and dry-run the same night: `bin/close_coastal_gym_front_to_rock.py` reads `core_gym_front_frame`'s top edge from the house file (a 6.3 m run from about (11.0, -1.45) to (6.0, -5.25)), and builds `core_gym_front_header` in sandstone along all 48 steps, filling gaps of 0.16 to 1.07 m up to 5 cm into the rock; without `--save` it saves nothing; `--preview=DIR` renders the arch before and after (`docs/images/gym-front-header-before-after-2026-11-18.webp`: the band closes the space above the arch from outside and inside; it steps slightly along the curve, smooth it later). **Tried again on November 19, through the overlap audits:** `bin/optimize_coastal_exports.py` gained `--geology-custody=DIR` (it works: the main sandstone exports losslessly, but the shell grows from 899 kB to 1.5 MB, and the committed shell was exported on October 28 before the custody existed, so do not use it for the shell); a plain `-- --only=home-shell --active-geology-ao` export adds only the header (+67 kB); the binding test then passes, but the ratchet fails: `core_estate_library_liftaway_roof | core_flora_yucca_skirt` crosses 0.2615 deep against a reviewed 0.233, most likely a roof change made in the house file after the October 28 export, which any re-export of the shell publishes. Resolve that crossing first (trim the roof or move the yucca, then review the pair), and only then ship the header with the audits, the static light cache and the loading sketch. The local changes were put back again. Earlier: tried on November 19 up to the export: `--save`, the header's light bake and the perch support all worked, and the wildlife test passed; then `test/test_coastal_overlap_audit.py` failed, as it must until the overlap audits are re-run against the exported shell, and the shell's export goes through the geology custody adapter (`bin/coastal_geology_export_custody.py`, an API with no command line yet). How to wire it, read from `bin/test_coastal_geology_export_custody.py`: with the house file open, `custody = install_geology_export_custody(source_path, sha256_of_source, out_dir)`, then the glTF export, then `report = custody.finish()`. Because `bin/optimize_coastal_exports.py` opens and prepares the house file itself, install the custody inside it, after its preparation and before its export calls, behind a new `--geology-custody=OUT_DIR` flag, and run `-- --only=home-shell --active-geology-ao --geology-custody=...`, so the local changes were put back. To finish, in one sitting (a long chain, best started fresh on the PC): run it with `-- --save`; bake the header's vertex light (`bin/bake_coastal_light.py -- --source=artwork/coastal-home/coastal-home.blend --prefixes=core_gym_front_header --report=...`); regenerate the perch support with `bin/build_coastal_perch_support.py`, because `test/wildlife-perch-contact.test.mjs` pins the house file's SHA-256; re-run the overlap audits and their summary with `--before` (as in `artwork/coastal-home/reviews/garden-refuge-2026-11-13/README.md`, "Reproduce"); then export the shell, bake the header's light (`bin/bake_coastal_light.py --prefixes=core_gym_front_header`), re-bake the static light cache, rebuild the loading sketch, run `bin/probe_coastal_roof_gaps.py` (note it cannot see that the header fills the gap, since the header runs into the rock; judge from a render), and run the gym's browser cases.
  - [x] Build the rower, bike, three bags, shelf, pendant and sill wash in Blender. All five native and delivered overlap checks passed.
  - [x] Check all five characters on the rower, riding seated and standing, and at the three bags. Closest sampled shin-to-handle clearance was 3 mm at the decoded triangle witnesses.
  - [x] Drive the three suspensions from hand contact and let both rotors coast. The browser holds the scene still under reduced motion.
  - [x] Compare the morning and evening room and sea-side views. The final transport bake accounts for 749,151 of 750,000 triangles. [Room review](images/gym-in-use-2026-11-19.webp).
- Codex directs and builds the gym in Blender and checks the athlete and the view from the seat on the laptop.
- **Size.** 0.3 to 0.5; 2 to 3 days. **Detail:** brief 2; takeover O4.

### 4. The speakeasy, a longer study, and the glass lift

- **His words.** "leverage the empty area of the study room, maybe it can be a better decorated speakeasy bar and also the study room can also further go into that area, and the elevator go down from speakeasy to bottom"; "a transparent cliff elevator ... while appreciating the view from ocean".
- **Where.** `docs/images/sirui-2026-11-16-house-at-night-speakeasy-and-lift.webp`: his orange ring is the dark rock right of the study, and his two lines run down to the beach.
- **Analysis.** A bar reached through a bookcase keeps the surprise the word speakeasy promises. The lift ties the house to the beach, and later perhaps to the sea below (item 9).
- **Next.**
  - [x] Three massings on paper, rendered in Blender's workbench (November 17): `docs/house/speakeasy-massing.md` (behind the bookcase, along the cliff face, a half level down; recommendation: along the cliff face with the bookcase door), drawn from the sea and in plan in `docs/images/speakeasy-massings-2026-11-17.webp` by `bin/render_speakeasy_massings.py`. The ring on his screenshot is the sandstone headland south of the cave study: it rises about 11 m above the study's floor, its sea face stands about 14 m out from the study's glass and about 7.5 m above the beach, which sets the lift's ride.
  - [x] One chosen with Sirui. **His answer, November 18:** "instead of abc, should be more like using the empty space in front of study instead further moving to left, same for the unused flat space instead of gym, to better use them. also the study and speakeasy should also have more protected and comfy feeling for safety instead of all exposed, though should still have great view". So none of A, B or C: the bar and the longer study go into the empty court in front of the study (between its glass and the cliff edge, under the overhang), not further south into the headland. And both rooms are refuges with a view (Appleton's prospect and refuge): the back to the rock, thick walls and deep reveals, a lower ceiling over the bar, the sea framed in a band or in openings rather than a room of glass, so it feels safe and comfortable and still looks out. Massing D, drawn the same night: `docs/images/speakeasy-massing-d-2026-11-18.webp` (`bin/render_speakeasy_massings.py --options=d-in-front-of-the-study`): the study grows forward under the overhang, the bar sits beyond it with a low ceiling and its back to the study and the rock, one deep framed opening to the sea, the lift at the court's sea edge. **His eye on D (November 18): the concept makes sense** (connected to the study but separate; the glass lift down to the ocean; the underwater exploration and swimming later, item 9). His addition: between the study and the bar, a semi-open leisure space with a function of its own, so he can go back to a quiet, private study quarter that stays connected to the living space: a chill outdoor dining place with access to the pool, and the BBQ, grill and mini fridge on this side. Massing E, drawn the same night: `docs/images/speakeasy-massing-e-2026-11-18.webp` (`--options=e-dining-terrace-between`): the study grows forward under the overhang; then the dining terrace, open to the pool's end on its north side, with the BBQ, grill and fridge in a counter against the rock on its south side; then the bar, low-ceilinged, with its framed opening to the sea; the lift at the court's edge. Its section across the study, `docs/images/speakeasy-massing-e-section-2026-11-18.webp` (`--views=section`): the court sits in a cave under a deep rock overhang about 10 m up, so the bar and the terrace are sheltered from above and behind and open only toward the sea, which is the protected-with-a-view feeling he asked for. Waiting for his eye; then the sheltering details at a closer scale (walls, reveals, the terrace's screens toward the study). Found from eye level the same night (`bin/render_coastal_rooms.py --rooms=none --only-views` with views at x -10.5, eye height 1.6, toward the sea and back toward the study): the court is not level; the sandstone rises on its south side and a deck with a brass rail sits at the pool's end, so the terrace and the bar need a level platform cut or built. Rendered again with the roof on (`docs/images/court-in-front-of-study-2026-11-18.webp`, Eevee, `preview.setup(..., cutaway=False)`): at x -10.5 the space in front of the study is a narrow passage, walled on both sides and roofed, that frames the sea at its end and looks back to the arched study glass with the pool to one side. It is already a refuge with a view; the design move is to widen it into the terrace and the bar while keeping its walls and its roof.
  - [x] Build the enclosed record room beyond the BBQ, the open fire loggia and the mountain gate. The walnut acoustic fan meets the carved vault. Curved saddle stools face a veined soapstone counter. A single upholstered back follows the open-air bench around a working brazier. The drawing still has softer sunlight on the terrace and greater depth between furniture and distant sea. [Same-eye comparisons](../artwork/concepts/coastal-home/2026-11-19/listening-loggia-concept-and-build-15.webp).
  - [x] Walk into the bar, board, descend, walk onto dry beach and return. The three open horizon widths increased from 214 / 203 / 197 to 624 / 535 / 507 pixels at the upper landing, mid-descent and lower landing. [Ride frames](../artwork/concepts/coastal-home/2026-11-19/cliff-lift-passage-11.webp).
  - [x] Seat the twelve walnut legs against the leather and paving. From the counter the two reading lamps now turn visibly around the horn bells and trace the edges of the stools. [The night visit beside the drawing](../artwork/concepts/coastal-home/2026-11-19/listening-room-lamplight-and-joinery-20.webp).
  - [x] Fit the 60 cm fridge beside the terrace grill and light its steel from the real cliff. [A cook’s view](../artwork/concepts/coastal-home/2026-11-19/terrace-steel-in-reflected-cliff-light-24.webp).
  - [x] Seat the illuminated stone in the listening cabinet so the whole face and rim can be seen between the horn mouths from the aisle and the settee. [The cabinet and its drawing](../artwork/concepts/coastal-home/2026-11-19/listening-room-stone-between-the-horns-25.webp).
  - [x] Open the side window above the interior settee. Fit the acoustic backing into the seat, carry sandstone over the doorway and let the parchment lamp reveal the walnut grain after dark. [The settee and the Pacific](../artwork/concepts/coastal-home/2026-11-19/listening-seat-and-pacific-window-26.webp).
  - The lower stop opens onto dry shore. The walk from there leads through the shallows into swimming and diving.
- Codex directs the massing studies and builds the room on the laptop. Sirui approved the November 19 listening-room drawing.
- **Size.** 1.1 to 1.9 for both; about 2 weeks. **Detail:** brief 3; takeover O5, O6.

### 5. The bedroom, as a room

- **His words.** "the bedroom can be bigger and much better well designed instead of just having a bed"; November 3: "my bedroom should maybe have curtain".
- **Next.**
  - [x] Plan on paper (November 17): `docs/house/bedroom-plan.md`.
  - [x] Build the larger window alcove with a reading chair, dressing bench, directed reading light and a moving linen curtain. [Window and bath views](../artwork/concepts/coastal-home/2026-11-19/ocean-bath-and-bedroom-08.webp).
- **Machine: PC.** **Size.** 0.4 to 0.7; 3 to 5 days. **Detail:** brief 4; takeover O7.

### 6. The arrival that reveals the sea

- **His words** (November 14). "the current entrance to house is a weird squarely resolving stairs ... it can lead into the main living room area better and the main entrance at the lower floor living should also be better designed so we can see sea view and get the wow moment".
- **Existing work.** Codex built a straight arrival in October that was never merged. Its worktree `straight-arrival-20261101`, uncommitted changes included, is in the PC archive in OneDrive (item 16).
- **Next.**
  - [x] Read that work (November 17, Claude). Codex built it from October 29 to November 1 on the house of that week. It replaces the old hall's turning flights with one straight descent cut as a closed, inclined shaft through the rock, following each flight and landing (a single sloped cut went through the third flight's treads in a rejected version); lines the cut with a limewashed vault; runs a rill of recirculating spring water in a channel beside the stair, spilling in sheets at the drops, with a dry stone crossing (`arrival-rill.mjs` moves fine ripples along it: prescribed flow, not a fluid solver); seats the railing on a closed stone stringer with continuous landing rails; and up top replaces the old entry pavilion, brings a private path along the ground's contours with local planting, and closes the old stair's opening at grade. Its light bake re-lights only the rebuilt parts and keeps every outside colour exactly; audits check the walking envelope and the water. What it means now: the scripts (`bin/refresh_coastal_straight_arrival.py` and `bin/coastal_straight_arrival_parts/`, about 1,400 lines) are a recipe to rerun against today's house, not a patch: its models and light data were made against a house that has changed since. As a design it is a compression and release (a lit, narrow descent, then the sea at the bottom), one of the three massings below. The worktree, uncommitted files included, stays in the OneDrive archive.
  - [x] Compare the existing turning approach with a straight vaulted descent and the three massing studies. Select B for the compressed approach and the delayed opening to the sea.
  - [x] Build the straight stair, oak side link and turning oak door. The upper floor stays reachable from the lower hall. The floor finish meets the existing oak and the first two treads.
  - [x] A first-time visitor can enter at the portal, descend, open the door and return. The native path has 61 support stations. The side link has 504 support and clearance probes.
- **Machine: PC.** **Size.** 0.6 to 1.0; about a week. **Detail:** takeover K, notebook card "An arrival that earns the sea".

### 7. Moving through the house

- **His words.** "the controllability of the visitor movement in 3d should be further improved".
- **Reference.** rewind's Harbour Stack, https://x.com/rewind02/status/2118404190041235738: hour buttons, ways to move (orbit, walk, boat) and six named views with a line of text each.
- **Next.**
  - [x] Audit as a visitor, with mouse, keys and touch. A first pass with the mouse and keys on a desktop (November 17, from the outside view): orbit 0.46 degrees a pixel across and 0.34 up and down, in the usual range; tilt from -20 to 77 degrees; zoom 17.5 percent a wheel tick, a little fast (10 to 15 is usual; softened to 12.4 the same night), radius 1.6 to 160 m; walking 2 m/s and running 4.2 m/s with Shift, as `walk-controls.mjs` designs them (the audit's first walk went into the pool, where water slows and floats the body by design, so its slower reading meant nothing); the walk stopped dead only once, afloat in the pool against its glass edge; walking into a wall at an angle slides along it, tested the same night on dry land: from 15 to 80 degrees off the wall the walker keeps all of its along-wall speed and never stops dead (a test in `test/coastal-walk.test.mjs` now holds this), so a walker stops only when heading straight into something; drag to look and Esc behave as designed. Touch, read from the code and its browser tests the same night: outside, one finger orbits at the mouse's top rate (a full swipe across a 390-pixel phone turns about 180 degrees) and two fingers pinch to zoom and slide to pan, as in a map; in walk mode, twin thumb sticks (left walks, right looks; 104 px across on a 390-pixel phone, up to 144 px on larger screens), a 12 percent dead zone, running at the rim, turning at up to about 140 degrees a second, a free finger to drag the view, two to pinch the lens, a tap to select, and a hint line that says so. Tests cover both sticks at once, a thumb lost when the page loses focus, pinch zoom and taps. What only a real phone can tell is the feel (stick size, turning speed, whether the hint is read); do it in the same sitting as item 1's phone check.
  - [x] Grounded click-to-walk, named destinations, a short controls key and two touch sticks. Jump, dive and surface share the normal visitor controls.
  - [x] Boat follows the bluff and passes the house. Visitors can leave during either leg. [Camera studies](film/shot-list.md).
- **Size.** 0.3 to 0.6; 3 to 5 days. **Detail:** brief 5; takeover Q.

### 8. Sound and music

- **His words.** On a walk where steps are heard: the same "when people in our thing walk past grass, scroll, enter water, swimming". On the synthesised sounds of November 15: "okish, maybe just use them in minor places". On music: violin first, then cello, piano, clarinet, guitar and a Dylan-style whistle; classical, with the feel of Bob Dylan's and the Beatles' instruments.
- **References.** rewind's walk with sound, https://x.com/rewind02/status/2121933776884269192; Abyssal Garden's live-synthesised sea, https://noniv.github.io/abyssal-garden/.
- **Next.**
  - [x] Recorded steps by surface, foliage, water entry, swimming and returning to dry ground. A deliberate page or room interaction can receive one short instrumental response after Sound is enabled.
  - [x] Five solo violin drafts informed five original two-player pieces and fifteen short recorded responses. Sirui asked for fewer attacks, time to recognize the opening before the reveal, and more forward motion. [Scores, intent and listening notes](house/world-music.md).
  - [x] The speakeasy's original pressing plays from the physical needle. The separate stereo instruments keep their place as a visitor turns or crosses the room. [Cover and design record](../artwork/concepts/coastal-home/2026-11-20/README.md).
  - [x] All five media have an original page soundtrack and subtle responses to deliberate interactions. The two horizontal controls choose Style and shared Volume even on ordinary reading pages. Fullscreen moves the same button to the house’s upper right. [Drawings and controls](../artwork/concepts/coastal-home/2026-11-20/README.md#the-house-under-glass).
  - [x] Four original recordings play from the homepage sleeves. Arrows flank the portrait and the seek bar shows the actual playhead. Moving to 3D or muting saves the position. [Listening notes](house/world-music.md#playing-a-record-at-the-desk).
- Codex composes and renders locally. The five latest ensembles remain open to Sirui’s musical judgment.
- **Size.** 0.5 to 1.0 for the sounds; 1.5 to 3 for the music. **Detail:** brief 6; takeover L3, L5.

### 9. La Jolla's sea under the surface

- **His words.** "later we can also study La Jolla local sea env".
- **Reference.** Noniv's Abyssal Garden, https://github.com/Noniv/abyssal-garden, live at https://noniv.github.io/abyssal-garden/ (about two million kelp leaves in raw WebGPU; MIT).
- **Next.**
  - [x] Study the place (November 17): `docs/sea/la-jolla-underwater.md` (the reserve, giant kelp, garibaldi, leopard sharks, sea lions, the canyon; green-blue water with 3 to 12 m of visibility, clearest in autumn; what that means for the build).
  - [x] Moving surface, short green-blue visibility, shafts, kelp, Garibaldi, schooling fish and seabed caustics across the crossing. [Regional study and implementation](sea/underwater-runtime.md).
  - [x] Visit the dry beach by lift. Swim out and choose Dive. Surface returns to the water directly overhead.
- **Size.** 2 to 4; 4 to 8 weeks; the study in a day. **Detail:** brief 7; takeover U.

### 10. The photoreal bar

- **His words.** "can you use code and things and blender etc. to get to similar or better quality for things we have?"
- **References.** William Faucher, https://www.fab.com/sellers/William%20Faucher, and his Easy Waterscape, https://www.fab.com/listings/ddd28113-6f59-4ba3-bf60-ad7b1920a547.
- **Next.**
  - [x] Our sea beside the bar, gaps largest first (T1), November 17: `docs/sea/photoreal-gaps.md` (no surf, no swell, a ripple that repeats, thin foam, wet sand that does not breathe, no underwater view).
  - [x] The first live surf now breaks, washes over sand and drains. Thin-film fine-pattern variation fell 72% in the matched crop after gating focused caustics by physical depth and foam.
  - [x] A 48-sample CPU Cycles shore reference uses the live camera and 81,030 samples of the same wave. The foam edge and brighter reflected sky in Cycles remain useful targets. [Images, camera and method](sea/shore-study/README.md).
  - [x] The wash opens into irregular pockets at the beach. The sun's refracted footprint softens the repeating pattern on the bed below the fire terrace. [Matched frames from both eyes](../artwork/concepts/coastal-home/2026-11-20/shore-and-terrace-daylight.webp).
- **Machine: PC.** **Size.** 0.1 for the side by side; 1 to 2 for the sea; 0.5 to 1 for the reference. **Detail:** takeover T.

### 11. The film

- **His words** (November 14). "a better mini-movie like experience", switching looks during a choreographed walk-through or drone flight, with the site's own music.
- **References.** Riley Brown's two-minute Blender film, https://www.youtube.com/watch?v=Bvb4DxB35MM (details: https://claude.ai/artifact/BkA6dzdGMx796WymCFpRyZ). techfren's headless Blender short, https://x.com/techfren/status/2119926681716834440. CCapture.js for frame-exact capture.
- **Next.**
  - [x] A shot list on one page (N1), November 17: `docs/film/shot-list.md` (nine shots, about two minutes).
  - [x] Thirteen accepted shots over 118 seconds. Film supports scrubbing, pausing, skipping and leaving. Reduced motion holds a still for each cut.
  - [x] Visitors can switch among all five looks during Film.
  - [x] An original 118-second chamber score follows the actual playhead. A switch beside Pause joins or leaves the performance in place. The stair and gym retain their physical sounds. [Shot list and live frames](film/shot-list.md).
  - [x] The first guitar phrase reveals the arch from offshore. The violin retraces that track at dusk. Film uses clear air and matches the sun’s height across seasons. Return restores the visitor’s own weather. [Drawing, desktop and phone](../artwork/concepts/coastal-home/2026-11-20/house-from-the-water.webp).
  - [x] Recorded La Jolla surf enters after the opening guitar. The same wave carries the returning violin through the cut into night. [Field recording and listening notes](house/world-music.md#the-sound-of-the-cliff).
- **Machine: PC** for overnight renders. **Size.** 1.5 to 3; 4 to 6 weeks. **Detail:** takeover N.

### 12. More worlds

- **His words.** A watercolour world that is "uniquely sirui ... vibrant color and wacky physics and expressive stroke"; pencil; the manners of _Common Side Effects_ and _Spider-Verse_; a thermal camera's view with real heat. "they should not just cheaply do a trivial shitty transform."
- **References.** Ebby Amir's Starry Night ride, https://starrynightrider.com. The shows themselves. A stop-motion film shot through a thermal camera (an Instagram reel; ask Sirui for a screenshot).
- **Next.**
  - [x] Each proposed world has its own drawing rules and visitor views for judging them. [Watercolour](worlds/watercolour.md) · [Pencil](worlds/pencil.md) · [Heat](worlds/heat.md) · [Comic print](worlds/comic-print.md) · [Field guide](worlds/field-guide.md).
  - [x] Give the house five drawn modes beside Photoreal. Cosmic cel, Field notes, Graphite noir, Brushwork and Thermal print each draw the house in motion. Thermal stores warmth in a contacted seat, cools after standing and permits a swing from the stone vault.
  - [x] Draw a first playable pencil room, and walk it against the same-eye study. [Three playable views beside the concept](../artwork/concepts/coastal-home/2026-11-20/pencil-rooms.webp).
  - [x] Watch the graphite horizon from the moving boat and read the desk beneath its lamp at night. The sea breaks the graphite along the lit face of each wave. In the study the back of the desktop takes hatching and the lamp reserves bare paper. [The two views beside Photoreal](../artwork/concepts/coastal-home/2026-11-21/graphite-sea-and-study.webp).
  - [x] The first Watercolour room anchors the warm/cool washes at the fireplace and the shared table, with violet shadows in the kitchen, the white of the paper and a small incandescent core. [The live hearth in all five worlds](../artwork/concepts/coastal-home/2026-11-19/hearth-five-worlds-12.webp).
- **Size.** 1 to 3 each. **Detail:** takeover J, notebook cards "A world is more than a filter" and "A world is a contract".

### 13. The house, designed further

- [x] The entrance garden and upper flight have three shielded lamps fitted to their actual stone surfaces. A second lamp 0.527 m above an inner tread gives the middle flight a visible destination. Native foliage shadows fall across the garden seat. [Night walk](../artwork/concepts/coastal-home/2026-11-19/entrance-lamps-13.webp).
- [x] Under the pool, three limestone-framed ceramic bays carry 96 folded fins across the exposed rock. The earlier 198-fin line dissolved at an oblique angle. Testing from two real beach positions now finds every fin centre visible. [Concept and playable frames](../artwork/concepts/coastal-home/2026-11-19/pool-ceramic-concept-and-build-15.webp).
- [x] Whole home opens the gym and en-suite roofs and carries their clifftop fittings and supported plants clear. With plants loaded, the exposed floor measures 24.90 of 29.63 m² in the gym and 11.96 of 14.28 m² in the bath. The dressing lintel rises while its narrow inland bearing stays in place. [Closed and open views](../artwork/concepts/coastal-home/2026-11-19/gym-and-bath-roof-13.webp).
- [x] The straight hall and side landing lead to the living floor and upper rooms. Lamps follow the visitor between them.
- [x] The five delivered skins have been measured through back squat, front squat, three bench variants and overhead press. The fitted front racks clear both sleeves and forearms, the bench clears the chest and the press clears each head. The public table records exact phases and a replay command. [Strength contact](house/strength-contact.md).
- [x] Whole home raises the native roof pieces and fades them as the section opens. Reduced motion changes directly between states.

**Machine: PC.** **Size:** 0.15 to 0.5 each. **Detail:** takeover B, H, O.

### 14. The site's pages

- [x] Reviewed reading and wayfinding on all 98 indexed HTML pages in a phone viewport, including 40 archive pages. Four longer reading journeys went beyond the opening. Five linked studies or recovery pages were checked separately. The compact CV now brings a chosen heading below its sticky Sections bar, and the Starter Pack’s inline link reaches the writing section. [CV](https://dylantao.github.io/cv/#academia) · [Research Skills Starter Pack](https://dylantao.github.io/blog/2026/research-skills-starter-pack/#3-learn-to-write-research-clearly).
- [x] Reading DesignWeaver from a filtered publication list and pressing Back returns to the same paper and open citation guide. The mobile reading review also restored link colour to the italic source titles in the [distributed-cognition essay](https://dylantao.github.io/blog/2026/specialists-generalists-ai-distributed-cognition/).
- [x] A mouse can now take hold of the nine drawings in the Spooder-Man costume picker. Seven fit in the 724 px strip on a laptop. A drag reveals the other two while the chosen picture stays open. The phone keeps its native swipe, and a click or keyboard choice interrupts the throw. [Artwork gallery](https://dylantao.github.io/projects/hci-spooder-man/#spooder-capsule).
- [x] Choose among five sitewide art styles. The paper, typography, control artwork, soundtrack, loading drawing and live 3D medium follow the selection. Daylight and evening remain independently adjustable.
- [x] Figures for both themes (Sirui, November 17: the keyed-out white backgrounds were not well done; reproduce the old designs as Figma-like vectors). DesignWeaver's and What Happened and Why's teasers are now SVG in `_includes/figures/`, following the site's theme inline and the reader's system theme on cards; the rule is in WEBSITE_DESIGN_HEURISTICS.md, "Visual Hierarchy". If another schematic shows a white box on the dark theme, redraw it the same way; plots and results stay images.

Item 2's data says where to start.

### 15. Research and speed

- [ ] Reduce the cost of the outside view at 2K (E1). The earlier RTX comparison found a fifth of the frame in the extra transmission pass. The finished view submits 14 transmissive meshes.
- [x] Measured all 14 water and glass surfaces from the default offshore eye. The pool changes 33,763 pixels, the hopper 81 and the upper bath water zero. Seven surfaces contribute to a combined 36,962 pixels. [Images and measurements](coastal-comparison.md#which-water-reaches-the-coastal-view).
- [x] Measured one reflected sun path through a day in all 16 lighting regions (R2). Afternoon bounce in the lounge, gym, living room and onsen survived longer shadow rays and denser sampling. [Probe readings and replay](../artwork/coastal-home/reviews/solar-bounce-2026-11-20/README.md).
- [x] Compared the four sea-facing rooms in their measured afternoon light. A settled repeat kept the fabric still in the living-room pair. The strongest visible benefit was the shaded oak in the lounge. [Images and replay](../artwork/concepts/coastal-home/2026-11-20/afternoon-and-ridge.md#the-afternoon-rooms).
- [x] The lounge now picks up the direction and colour of reflected daylight as the sun moves. At 2:15 p.m. it reveals the grain in the shaded oak while the hearth keeps its highlight. The test held out 504 sun directions across seasons. The fitted data arrives when a visitor approaches the lounge. [Playable comparison and calculation](../artwork/coastal-home/reviews/solar-bounce-2026-11-20/LOUNGE.md).
- [x] Separate reviewers examined the film’s architecture, the driver timing and a visitor’s public screening before the startup change. The complete coast stays in the opening. [Reviews and replay](film/shot-list.md#waiting-for-the-first-image).
- [x] Step outside now reveals the planted headland while the visitor can still turn or walk. At native 2K it appeared after 27 seconds, where the previous moving view was still bare at 90 seconds. The first outside frame and sustained outdoor frame time remain expensive on the laptop. [Photos and timings](coastal-comparison.md#what-delayed-the-trees).
- [x] Compared two immutable builds on Intel Arc at 2560 × 1440. All five public looks kept their three matched camera views. The outside took 233–250 ms per frame, with roughly 3,965 draw calls. The 30 pictures, cold startup and separate warmed measurements can be reproduced with [the comparison command](coastal-comparison.md).
- [x] The lighting cache packs the same numerical values into fewer bytes. Adding the lounge left 57 bytes free in the 4 MiB opening scene. The new bake leaves 19,426 bytes free on this laptop and loads the same directional reflection when the visitor reaches the room. A future learned approximation would have to beat this lossless baseline. [Packing and replay](../artwork/coastal-home/reviews/solar-bounce-2026-11-20/LOUNGE.md#delivery-of-the-base-field)

**Machine: PC** for measurements. **Detail:** takeover E, R, I, S.

### 16. Housekeeping

- [x] The PC archive in Sirui's OneDrive, `site-pc-archive-20261117`: 42 branches and the October worktrees' uncommitted changes, with a README. Keep it private; some may hold material from a private study that must never be published. Triaged November 17 (`TRIAGE.md` there): 35 branches are almost certainly superseded (they conflict with main, and main has rewritten every file they touched since), 4 add nothing, and 7 carry files main never got; those 7 were read the same day: what main never got is October review renders and notes, four small tests and one module from features that landed differently since. Nothing needs folding in; the archive is history.
- [ ] Follow AGENTS.md's standing rules: the end-of-batch code activity refresh, Google Scholar freshness, and never pushing during the nightly metrics run.
- [ ] Known CI flakes: takeover G.
- [x] The November 20 metrics scan reconciled the public contribution calendar and published the profile. Build Rhythm received the verified activity. The previous night’s parity failure is resolved.
- [x] **Every leftover PC worktree checked for unfinished work** (November 18, Claude, at Sirui's request: "check that branch is safe to remove with no remaining todos or half progress there"; each uncommitted file compared with `main`). Safe, nothing unique: the two research worktrees (an outdated note, a one-line note), `public-base-layout` (a browser log), the clean `coastal-physics-september` and `site-review-september`, `robot-performance-october` (four manifest lines), `coastal-models-september` (a September grip-targets module; hand grips landed differently in `lift-rig.mjs`), the QA mirrors `cqa1102` and `dqa1103` (all 1,500 of their new files are on `main` byte for byte; the rest are config, data and scene files `main` has changed since), `cqa1103` (its brand-production purgecss change landed on November 3 in `66e3ae1b5` and `db85127b4`), and `straight-arrival` (read; item 6). The two clean ones (`coastal-physics-september`, `site-review-september`) were removed the same day without force. Two carry work `main` never got, now listed below; with those recorded, every worktree and branch is safe to remove (by hand, without force where it is clean; the archive holds the rest).
- [x] Reviewed the older coffee experiment against the current kitchen. Breakfast already includes picking up the cup, carrying it, drinking while seated, and returning it. The alternate chair choreography remains a separate design idea.
- [x] Reviewed the older cliff builder. Preserve the current native coast. A future terrain cut starts from a named visual defect in the current house.
- [ ] Finish tidying the old PC when it is available. On November 18 the archived changes in the remaining October worktrees were compared with main. Check each named worktree and its archived patch on that PC before removing it. The private OneDrive inventory has the per-worktree decisions.

## Done recently

- **November 18.** DesignWeaver's and What Happened and Why's figures redrawn as theme-following vectors (no more keyed-out fringes on the dark theme). The house plans moved with Sirui's answers: speakeasy massings A to C, then D (in the court in front of the study) and E (with a dining terrace between the study and the bar), the gym's garden side F (open to the sky, the pergola and dining moving to the study side), sections and eye-level views of both, all from `bin/render_speakeasy_massings.py`. A probe for gaps between the house and the rock (`bin/probe_coastal_roof_gaps.py`) and the gym header that closes the one Sirui saw, in its build script but not yet run into the site. Every leftover PC worktree checked for unfinished work: two pieces recorded in item 16; the two clean ones removed.
- **November 17.** The painted world's second pass, then: calmer at night, a dusk with form, rock modelled as masses, strokes that wrap rounded things, half the strokes on phones and small machines, its GPU cost measured, and a public Realistic / Painted choice in the Rooms panel. Visitor data: reading works, test browsers no longer report, a report script, events for clicks, keys and the sound switch. DesignWeaver's first paint on a slow phone brought from about ten seconds to 2.35, level with the other pages (its background image 170 kB to 46 kB; figures below the fold lazy). The paper-accent generator renders again. The PC's 42 old branches archived in OneDrive and triaged: nothing needs folding in; by the end of the night 38 local branches were deleted (the last six with their clean worktrees) and eight remain besides `main` (item 16). The hand-over to Codex, and this list. Late that night: rule sheets for all five drawn worlds; plans on paper for the gym, the speakeasy, the bedroom, the film, the sea below and the photoreal sea's gaps; the October straight arrival read; the movement audit finished (walls slide, now tested; touch read from code and tests); project pages' first screens checked; and the lift audit (H5), which fixed a 13 cm jump of the press bar and hands as the bar cleared the head.
- **November 16.** The orange that rolls off the Page not found page into the footer's sea. Calm drawn looks. The painted world's first pass. A designed sea and sky. The cartoon's colour rebuilt.
- **November 15.** The footer's lit building reflected properly. The novelty passage in the research starter pack. A sound engine behind `?sound=1`, judged "okish".

## Progress notes

Add a dated line under the item you worked on, and keep the long story in the takeover notes' notebook, so this file stays a list.
