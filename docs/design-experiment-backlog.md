# Design Experiment Backlog

This is the durable queue for visual and interaction ideas that are promising but not yet proven. It keeps the site's design spine alive without turning every reference into production code.

Use this alongside [`WEBSITE_DESIGN_HEURISTICS.md`](../WEBSITE_DESIGN_HEURISTICS.md). Before shipping an experiment, fill every field, inspect the rendered route, and record Sirui's keep/revise/remove decision. A reference is permission to study a principle, not permission to copy code, assets, or visual identity.

## Experiment Record

| Field           | What to record                                                                             |
| --------------- | ------------------------------------------------------------------------------------------ |
| Hypothesis      | The visitor problem and the specific improvement expected.                                 |
| Route           | The smallest public surface where the idea can be tested.                                  |
| Reference       | The source that shaped the idea and what was learned from it.                              |
| Licensing       | Whether code/assets may be used, what credit is required, and unresolved questions.        |
| Visitor benefit | What becomes clearer, easier, more meaningful, or more delightful.                         |
| Budget          | Performance, accessibility, motion, privacy, and maintenance limits.                       |
| Status          | `idea`, `scoped`, `prototype`, `implemented`, `kept`, `revised`, `removed`, or `deferred`. |
| Evidence        | Comparable screenshots, measurements, tests, and observed tradeoffs.                       |
| Sirui decision  | Keep/revise/remove plus the judgment behind it.                                            |
| Revisit trigger | A concrete event that makes another pass worthwhile.                                       |

## Current And Deferred Experiments

### December 25 · Find a paper, a result or an example from memory

| Field           | Record                                                                                                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hypothesis      | A local model could rank existing links when a question shares few words with a title, a measure or a remembered prompt.                                                                                                         |
| Route           | Site search, beginning with the DesignWeaver page and its study sections.                                                                                                                                                        |
| Reference       | [Browser availability and model sizes](../artwork/concepts/looks/2026-12-25-local-search/README.md#check-the-cost-first). WebGPU support alone tells us little about what is ready to use.                                       |
| Licensing       | Only our existing search and paper data ship. Check the license and redistribution terms for any future model.                                                                                                                   |
| Visitor benefit | Find the relevant experiment, tell fit to the brief from novelty and recover a specific chair prompt.                                                                                                                            |
| Budget          | No new model download, remote query, query logs or generated statistics. Keep direct links, keyboard use and the existing fallback.                                                                                              |
| Status          | Section links implemented locally. On-device ranking deferred.                                                                                                                                                                   |
| Evidence        | [Two engines and three tasks](../artwork/concepts/looks/2026-12-25-local-search/README.md). A separate check of the actual site search found the intended first result on 10 of 10 authored queries after the change, up from 3. |
| Sirui decision  | Pending.                                                                                                                                                                                                                         |
| Revisit trigger | A model is already available on a visitor device. Compare held-out questions with the current palette, including wrong destinations and latency.                                                                                 |

### December 24 · Compare the opening of a lamp and the outline of a leaf

- **Hypothesis** — Small geometric features expose changes that a whole-image average hides. They can rule out an expensive replacement early.
- **Route** — Offline Graphics Lab fixtures first. Keep existing meshes in the house.
- **Reference** — [Research notes and experiments in order](graphics-study-2026-12.md) link the papers, implementation constraints and comparisons for the two GPU APIs, representation, motion and presentation.
- **Licensing** — Existing site geometry and original scripts. Review code, weights and asset redistribution before adding any third-party implementation.
- **Visitor benefit** — Keep thin rims, shadow shapes and the silhouette of the tree clear on close inspection.
- **Budget** — No downloaded runtime code or weights for these experiments. Check relighting, fallback, measured device cost and initial transfer before a live trial.
- **Status** — Prototype. Position precision and a planar Fourier fit tested. Full encoded assets, sorting, neural stylization and native kernels remain open.
- **Evidence** — [Four lamp views on both GPU paths and 108 silhouette comparisons](../artwork/concepts/coastal-home/2026-12-24-lantern-precision/README.md). [Graphite during a roll](../artwork/concepts/looks/2026-12-24-graphite-roll/README.md) applies a separate lighting idea.
- **Sirui decision** — Sirui requested experiments and a research list. The recommendation to continue with sixteen-bit positions is the builder's.
- **Revisit trigger** — A complete encoded lamp can be compared against the same parts in geometry, or a more complex shape warrants a contour representation.

### December 14 · Study one paper lamp in section

- **Hypothesis** — A visible lip and a recessed support ring give the viewer a way to read the opening and the thickness of the shade. If the opening looks sealed even in section, changing exposure will never fix it.
- **Route** — The house at dusk. Match the current eye-level view, a view from below, a view from above and one cut through the lamp axis. Keep a person or a familiar object in the wide view for scale.
- **Reference and licensing** — Sirui suggested [Sculta](https://github.com/wrong-nebula/sculta) on December 14. Try its solid modelling and validation offline on the ring and lip. Keep the existing lamp as the control. Review the pinned tool's license before use. Use original geometry only.
- **Visitor benefit** — A reader can see why the paper glows softly while the open end casts a more concentrated pool of light.
- **Budget** — Compare the two meshes at the same light level before varying the diffuser in Three. Record triangles, draws, bytes and frame time. Keep tooling out of the page and preserve the low tier.
- **Status** — [Geometry study](../artwork/concepts/coastal-home/2026-12-14-lamp/README.md) on the delivered upper-library shade. Both ends are closed. Removing the lower cap from a copy opens the axis. No install, dependency or change to the live lamp.
- **Evidence** — Save the section and four matched pairs. Reject a floating ring, a seam visible through the paper, clipped highlights, new flicker or a cost outside repeat variation. A frame-stepped [HyperFrames](https://github.com/heygen-com/hyperframes) plate could explain the light paths in the book. Measure interaction in the actual viewer.
- **Sirui's decision** — He asked for diffuse light through the paper and a clearer beam at the opening. The ring is a proposed test.
- **Revisit trigger** — Compare the open copy with the original from below, then decide whether the bare edge needs a lip. Three brass hoops already exist. Keep their support and check for any back faces lost through the opening.

### December 7: surfaces and light that read as real

- **Hypothesis:** The 3D home and the desk mug still read as made by a program in places: one roughness over a whole object, light with no clear direction, shadows lifted until nothing is dark. Small-scale variation in each material, a directional key with contact shadows and occlusion, and an exposure that lets shadow be shadow should make the same scene read as a real place without more geometry.
- **Route:** The desk mug first (one object, with its own render harness on the PC at `tools/out/mug-shark/h.cjs`), then one room of the 3D home at one hour.
- **Reference and licensing:** A Red Note video Sirui sent on December 7 about why 3D made with AI looks fake; the lesson is in `WEBSITE_DESIGN_HEURISTICS.md` under "Surfaces And Light In 3D". Principles only.
- **Visitor benefit:** The things on the desk and in the house feel touchable, and the light says what time it is.
- **Budget:** Procedural maps drawn on a canvas at load or baked on the PC; no new requests beyond small textures; frame time measured with the CPU slowed four times on the standard tier; calm and beautiful, never eerie.
- **Status:** `idea`.
- **Evidence:** Before-and-after captures of the mug at 65 degrees and the same hour, a count of dark pixels, and frame time.
- **Sirui decision:** He sent the video so that it would be learned from (December 7).
- **Revisit trigger:** Once he has judged the third shark.

### December 7: explainer clips rendered from the site's own HTML

- **Hypothesis:** Posts and talks would carry ideas better with short moving explanations (a diagram that builds, a walk through the 3D home), and the site already has the parts in HTML and Three.js. Rendered frame by frame to video, they also travel outside the site.
- **Route:** One clip for the portfolio post (todo S4), rendered on the PC.
- **Reference and licensing:** HyperFrames (HeyGen, Apache-2.0) or Remotion (its own licence) as renderers, FFmpeg to encode; see "Tools For Things That Move" in `WEBSITE_DESIGN_HEURISTICS.md`. Nothing is installed without Sirui's yes; with no install, Playwright frame capture can make the frames.
- **Visitor benefit:** An idea understood in ten seconds that would otherwise take a paragraph.
- **Budget:** A clip only adds to a still and the words, which carry the idea alone; reduced motion shows the still; files stay small and load lazily.
- **Status:** `idea`.
- **Evidence:** None yet.
- **Sirui decision:** He asked for tools for "moving sdlides, etc. epxlainer etc." (December 7).
- **Revisit trigger:** When the portfolio post's visual story is drafted.

### December 7: graphite and one orange (the orange was turned down)

- **Hypothesis:** On the reading pages the six looks change only the paper tint and the heading face, so a visitor who picks "Graphite noir" gets the ordinary blue interface on grey paper. If the pencil look commits to one idea, a page drawn in graphite whose only colour is the orange, it becomes the clearest statement of the site's identity instead of a tinted copy.
- **Route:** Home first, under `html[data-art-style="pencil"]` only. The look is opt-in, so no visitor meets it without choosing it.
- **Reference and licensing:** Diagram Design (Cathryn Lavery) for rationing one accent to one or two things a figure; Hallmark for "one thing a page is remembered by"; Frontend Slides for committing a style to a single visual thesis. Principles only. The site's own rule that orange is identity, and Sirui's "no cheap filters". All drawing is ours.
- **Visitor benefit:** The look they chose is visibly a different drawing of the same place, and the orange reads as the sun it stands for.
- **Budget:** CSS tokens for one look, no new requests. Links and controls move from the hour's accent to ink, so state must be carried by weight, underline and tone, and every pair must pass the contrast contract in all four hours. The portrait needs a real graphite drawing made on the PC; a CSS grayscale is only a stand-in and must not ship as the answer.
- **Status:** `prototype`. The token part is built, for all five drawn looks and not only graphite: filled buttons, chips, the selected tab and soft edges now take each look's ink (`_sass/_coastal-media.scss`, the shared look rule). Graphite's filled controls are inked (graphite fill, paper text; chalk by night), because a grey tonal button read as switched off. Photoreal is untouched, checked pixel for pixel on the nav, the buttons and the label. Still an idea: the graphite portrait, and whether links in graphite should be carried by weight and underline alone.
- **Evidence:** December 7 captures of home, a project page and publications in all six looks at noon showed the same blue buttons, chips and links in every look (`sheet_looks_home.png`, `sheet_looks_project.png` in the December 7 critique folder on the PC). After the change, measured from captures of home at noon and evening in the five looks: the filled button's text is 6.0:1 to 8.4:1 against its fill (before, 5.3:1 to 6.4:1) and the selected tab 6.4:1 to 11.5:1. Before beside after: [`look-ink-controls.png`](design-reviews/2026-12-07/look-ink-controls.png). Known tension: in the Brushwork look the ink is a rust close to the orange, so the identity dot is less distinct there.
- **Sirui decision:** Decided against the orange, December 7. Before seeing this he dictated his own rule for the look: "all of them are only black and white with like shade of gray", a "black and white pencil pen drawing" with a "gradient of gray". So Graphite noir has no colour at all, the identity dot included, and the one-orange idea is closed for this look. The inked controls stay. The contract is in [look-worlds.md](look-worlds.md), section 4, and the page world is being built on `work/look-graphite-20261207`.
- **Revisit trigger:** The graphite portrait, drawn on the PC, once the page world is merged. A greyscale filter is the floor that guarantees his rule, not the drawing.

### December 7: plain-word labels

- **Hypothesis:** The small tracked capitals in a monospace face above headings ("THESIS THREAD", "DESIGN LENS", "MOVES") came from Stripe as a pattern. The home page carries about sixteen of them, and some are under 11 px. Two of the ten skills studied on December 7 name this exact form as what every generated page now does. Labels in the body face, in sentence case, one step smaller than body, with the orange dot kept where it marks a section, should read calmer and more like a person wrote them. Labels that carry no fact their heading lacks should go.
- **Route:** Home, then the label styles sitewide (58 `text-transform: uppercase` declarations across 12 Sass files).
- **Reference and licensing:** Hallmark's eyebrow test and its ban on tracked-capital labels; Taste Skill's sentence-case rule. Principles only.
- **Visitor benefit:** Fewer things shout; the headings lead; nothing a visitor must read is under 12 px.
- **Budget:** A token for label case, tracking and family so the decision is one line and reversible. Monospace stays for code-like strings, dates and counts. No copy changes except deleting labels that fail the eyebrow test, each listed for review.
- **Status:** `idea`.
- **Evidence:** December 7 captures; the type census from `bin/lab_audit.cjs` once it lands.
- **Sirui decision:** Not yet shown to him. He said on December 6 that the selected publications' text hierarchy was "a bit too busy".
- **Revisit trigger:** A before-and-after sheet of the home page with the token switched, in light and dark.

### December 7: a labelled section rail on wide screens

- **Hypothesis:** On a 2560 px screen the home page's section rail sits alone at the far left as a pale pill with seven ticks at roughly 1.2:1 against the page. It is wayfinding nobody can find. With the room a wide screen has, the rail can show its section names at rest, in the metadata role, with ticks at 3:1 or more.
- **Route:** Home at 1600 px and wider; the collapsed rail below that keeps its shape with ticks that pass 3:1.
- **Reference and licensing:** Scroll World's quiet route rail of labelled dots; WCAG 1.4.11 for the contrast of meaningful marks. Principle only.
- **Visitor benefit:** A six-thousand-pixel page shows where you are and what is ahead without hovering.
- **Budget:** CSS only; ordinary links; keyboard reachable; no scroll listening beyond what the rail already does.
- **Status:** `idea`.
- **Evidence:** `crop_rail.png` in the December 7 critique folder on the PC.
- **Sirui decision:** Not yet shown to him.
- **Revisit trigger:** The next sitewide pass on wide screens.

### December 7: a field-note stamp, his hand, and the looks written down

Three smaller ideas from the same study, kept together until one is picked up.

- **A field-note stamp.** In the "Field notes" look, a margin note on each reading page with the place, the hour and the tide, from the La Jolla clock the site already keeps. One persistent mark makes every page feel like the same notebook (after the corner note in one of Frontend Slides' templates). Budget: text only, the metadata role, hidden from the accessibility tree if it repeats what the page says. Status `idea`. Revisit when the Field notes look gets its next pass.
- **His hand.** If the drawn looks gain a display voice, it should be lettering from Sirui's own handwriting, not a typeface chosen because another has become common. Four of the ten skills ban Inter; the heuristics refuse that reasoning, and this is what we would do instead. Needs a page of his handwriting. Status `idea`. Revisit when he supplies a sample.
- **The looks written down.** One short contract for each look: the atmosphere in a sentence; paper, ink and accent, each with a value and a job; type; line and edge; what moves; its one signature; what to do and not do; known gaps (after Frontend Slides' design documents and Stitch's DESIGN.md). The words must be generated from, or checked against, the tokens so they cannot drift. Benefit: Codex, Opus and Fable describe a look the same way. Status `idea`. Revisit before the next look is added or when two models disagree about one.

### November 15: a key for the hour

- **Hypothesis:** Sound that follows the hour and the visitor's own gestures makes the site feel made rather than assembled, the way its motion does, provided it is asked for, quiet, and never out of tune with itself.
- **Route:** Every human page, behind `?sound=1` (withdrawn by `?sound=0`). The switch is in the theme panel, beside Pause motion, and is hidden from visitors who have not been offered it.
- **Reference and licensing:** Brian Eno's _Music for Airports_ (1978) for the bed's method: loops of unequal length that never line up again. John Chowning's frequency modulation (1973) for the struck bar's first instant. The W3C Web Audio API and the browsers' autoplay rule. All notes, voices and code are original; there are no audio files and no samples.
- **Visitor benefit:** A switch answers with a rising or falling pair, the navigation is a scale under the pointer, a panel opens on an arpeggio, the hour changes key with the palette, and a slow bed sits under the page. Sirui, November 14: "a senior game designers told me sound is soul of game and animation".
- **Budget:** An ordinary visitor loads one script of about a kilobyte that does nothing. An offered visitor fetches about eleven kilobytes of minified modules when the switch is shown. No audio context exists before the click that turns the switch on; a hidden tab is suspended; one limiter; a switch peaks near -15 dBFS, a pointed-at link near -25, the bed averages near -38. Pointing plays only for a mouse.
- **Status:** Prototype, pushed behind the flag on November 15.
- **Evidence:** `test/site-sound-score.test.mjs` (the notes' arithmetic), `test/visual/site-sound.spec.js` (nothing fetched or made without the offer; one running context after the click; hidden is silent; every sound's level), and `node bin/render_site_sound.cjs`, which writes a WAV file, a spectrogram and measurements for every sound, each hour's bed and a 90-second day. It was composed and checked by an agent that cannot hear.
- **Sirui decision:** Open. He asked for it and has not heard it. Listen to `day.wav` or turn the switch on with `?sound=1`, then keep, revise or remove.
- **Revisit trigger:** His first listen; any report that a sound is tiring by its tenth repetition; a page where gestures and bed clash; a browser that plays before the switch.

### October 28: daylight coast and optional phone tilt

- **Hypothesis:** A pale atmospheric horizon and terrain-colored distance will read as daylight more clearly than the gray backdrop. A small shared camera movement will make the coast respond coherently to mouse movement or an explicitly enabled phone tilt.
- **Route:** Human-page footer, with the existing shared coastal light on the Connect/project miniature. Phone tilt is confined to the footer. The house, research diagrams, reading surfaces and locked copy are outside this experiment.
- **Reference and licensing:** Existing USGS 3DEP relief and OSM footprints retain their recorded provenance. New world-coordinate ground-cover shading is authored, not surveyed. Device input follows the W3C orientation specification and WebKit's user-activation permission requirement.
- **Visitor benefit:** A more coherent hour of light, a steady horizon and an optional tactile way to explore the miniature without interrupting scrolling.
- **Budget:** No new downloaded texture, model, dependency, render target or animation loop. The camera is bounded to 0.32/0.15 scene units. Sensor listeners are opt-in and detach offscreen, in hidden pages, during drags, reduced motion and Pause motion. Denied/no-data cases retain swipe controls.
- **Status:** Implemented and verified in native Chromium, WebKit/iPhone emulation and Linux software Chromium; physical iPhone verification remains separate.
- **Evidence:** [Daylight/motion review](../artwork/la-jolla/reviews/daylight-tilt-2026-10-28/README.md), including native before/after images, source/served-byte bindings and browser results.
- **Sirui decision:** The October 28 request authorizes this attempt. Appearance and physical-device feel remain open to his review.
- **Revisit trigger:** A mismatched hour, visible background jump, distracting parallax, lost native scroll, a permission prompt without a tap, or actual phone feedback.

### October 28: an orange floating in ocean

- **Hypothesis:** Sirui rejected K, the separate dot-on-waves and monochrome reflection N. His clarification keeps a round orange partly submerged behind blue waves, with tiny warm highlights. Shared sky color and sun position give both a subtle variation through the day. A personal discovery turns the serious name into a floating phrase and lets “Sirui” drift away.
- **Route:** The navbar on human routes; the browser and home-screen icons share the still silhouette. The home link and the AI profile route keep their accessible identity and destination.
- **Reference and licensing:** Sirui's own floating-orange story, developed with the existing Susan Kare study. Original SVG, Liquid, Sass and JavaScript; no imported art or font.
- **Visitor benefit:** A composed first impression with a small personal surprise on discovery, and a clear return to the name through the native home action or refresh.
- **Budget:** No new request or dependency. CSS-only motion after a 120 ms pointer dwell or keyboard focus; pause when hidden. Fixed name bounds, no navigation movement or glyph scaling. Touch remains a native home link. Reduced motion shows the complete phrase without motion, and no JavaScript keeps the serious identity.
- **Status:** Authored candidate under rendered verification. Earlier K evidence does not establish acceptance of this appearance.
- **Sirui decision:** The October 28 instruction authorizes this concept and persistent drift behavior. Final appearance feedback is separate from functional evidence.
- **Revisit trigger:** Sirui's rendered review, any name/story clipping, a navigation collision, a reload that immediately replays the story, or an accessibility regression.

### Final October 23 reconciliation

The earlier decisions below retain their original measurements and reasons. The final continuation implements an opt-in moving-TAA study with actual geometry/bone/CPU motion, depth rejection, reactive coverage and measured moving-pose improvement; see [method and limits](../assets/js/home-scene/TEMPORAL-AA.md). Its public spatial default remains in place. The former TAA revisit gate is met for this bounded experiment, rather than silently extending the result to every water, lighting or device case.

Two [genuinely trained comparisons](graphics-representation-review-2026-10.md#trained-comparisons-and-adoption-decisions) now have owned inputs, real weights, held-out evaluation and native browser costs. Both are rejected for adoption because fine detail deteriorates; the original image and relightable mesh remain. This resolves the present replacement assessment, without reproduction credit for the named factorized, neural-LOD, anchor/compressed/dynamic, learned-discontinuity or learned-style families. Their specific future gates remain documented. Sirui's instruction authorizes completing bounded work and retaining honest notes; it does not supply an invented aesthetic approval.

### October 20 queue, reviewed October 23: more detail in fewer bytes for the 3D home

- **Hypothesis:** Full screen on a 4K display now draws at the screen's own resolution, so the home's polygons, textures and baked light show their limits up close. Sirui proposed two angles that could add detail without adding download: change the representation (Gaussian splats and their compressed neural variants, factorized or neural fields, neural level of detail) and optimize it for the home's real views, including temporal compression for what moves (water, cloth, characters). A separate angle is non-photorealistic, stylized rendering backed by recent papers.
- **Route:** The Graphics Lab first (`/projects/graphics-lab/`, one experiment and record entry per technique, matched views against today's geometry); the home only after a measured win.
- **Reference:**
  - Gaussian splatting: Kerbl et al., "3D Gaussian Splatting for Real-Time Radiance Field Rendering" (SIGGRAPH 2023), plus its compressed and anchor-based descendants and the 4D (dynamic) variants for temporal compression.
  - Neural level of detail (Sanja Fidler's and Alec Jacobson's groups at the University of Toronto with NVIDIA): Takikawa et al., "Neural Geometric Level of Detail" (CVPR 2021) and "Variable Bitrate Neural Fields" (SIGGRAPH 2022).
  - Hao Su's group at UC San Diego: compact factorized fields, for example TensoRF (Chen et al., ECCV 2022).
  - Infinitely zoomable images with sharp edges: Belhe et al., "Discontinuity-Aware 2D Neural Fields" (TOG 2023), Tzu-Mao Li's group at UC San Diego. Its neural follow-up from Alec Jacobson's group at the University of Toronto is Liu, Wang, Fisher, Aneja and Jacobson, "2D Neural Fields with Learned Discontinuities" (Eurographics 2025).
  - Stylized rendering: survey the recent NPR and stylized radiance-field papers, alongside the queued GPT-7 art-direction entry below.
- **Licensing:**
  - Inria's original 3DGS code is research-only (non-commercial). Prefer permissively licensed reimplementations, such as gsplat (Apache-2.0) or Spark (MIT), and our own training on our own renders.
  - Check every paper's code release before any use; ideas and published methods are fair to reimplement.
- **Visitor benefit:** Crisper close-ups and full screen without longer loads; a lab page that teaches what each representation buys.
- **Budget:** First-load bytes must not grow; fine detail streams only near the camera or in full screen. Stay on WebGL2 with a geometry fallback. The earlier Pacific print splat study (below) found no advantage over textured geometry for a single drawing, so each prototype must beat today's geometry on matched captures, bytes and frame time.
- **Status:** Source/fit review and separate static ink prototype completed October 23. The final continuation completes two trained comparisons and rejects both for adoption; the other named pipelines remain future research.
- **Evidence:** [Primary-source method/fit review and later trained results](graphics-representation-review-2026-10.md), including compressed/anchor/dynamic Gaussian descendants, neural LOD/bitrate, both discontinuity-field methods and learned stylization. The separate screen/surface-ink comparison adds no downloaded asset or render target and never changes the active Realistic home. The prior [image-derived splat study](../artwork/coastal-home/splat-lab/FINDINGS.md) remains distinct from trained 3DGS. Actual trained bytes, held-out results and browser costs are now recorded for the two bounded candidates; neither establishes a production quality/runtime win.
- **Sirui decision:** October 23 instruction authorizes finishing the queue and retaining notes for work that cannot be done well. This review keeps the functioning relightable mesh; a trained replacement has not earned adoption.
- **Revisit trigger:** A later candidate must improve the measured loss of thin detail and satisfy the required relighting/depth contract at complete payload and browser costs. Each unreproduced method retains its own input, training and licensing prerequisite in the review.

### October 19: deck faces that name what they hold, a default-open revamp, and a performance page

- **Hypothesis:** Sirui asked why the graphics and optimization work had no project pages he could see. The Graphics Lab sat two closed decks down on `/projects/`, and the performance work existed only in the lab's technical record, kept off the lab's page. If a closed deck names what it holds and the top deck starts open where there is room, the hierarchy (website revamp → 3D home → Graphics Lab) stays and nothing in it is hidden; a page of its own makes the performance work a story instead of a record entry.
- **Route:** `/projects/` (every deck's face, the revamp open by default at 992 px and wider), `/projects/graphics-performance/` (new, a child of the Graphics Lab), `/projects/graphics-lab/` (a Performance row and a route from the top), `/projects/homepage-desk-scene/` (its card teaser).
- **Reference:** The glass pass's decks (below). Nothing new imported.
- **Licensing:** Original site-owned Liquid, Sass and JavaScript; the new stills are frames of the live scene, scaled, never retouched.
- **Visitor benefit:** A deck's face reads "Inside: The 3D home, Graphics Lab, Performance, Light Paths, La Jolla, duh & P and 8 more", each name a link straight to its page, and the Graphics Lab's face names its groups and its write-up. On wide screens the revamp starts open, so its projects and the 3D home's contents are in view without a click; phones and tablets keep closed decks with the same names. The performance page shows where each frame went, what each change saved, what was dropped, the WebGPU decision, the 2D page fixes and the next moves in order.
- **Budget:** No new requests on the closed faces; the default-open level loads its eleven card pictures on wide screens, which the idle warm-up already fetched. A shared `#deck/<slug>` link still wins and scrolls; the default opens in place without touching the address. Reduced motion and automation see the same still state.
- **Status:** `implemented` on `agent/showcase` for coordinator review.
- **Evidence:** Before and after captures under `.jekyll-cache/visual-qa/showcase/`; the checkpoint of the projects index, the Graphics Lab, the new page and the 3D home at 1440, 1280, 768 and 390 in light and dark; `test/project-decks.test.mjs` for the start-path rule; the sitewide nesting case for the names on each face and the default-open state.
- **Sirui decision:** Pending: the title "Making the 3D home fast", the short names on the faces (`chip` in `_data/project_cards.yml`), the default-open revamp, and the 3D home's new teaser (the cutaway house at golden hour).
- **Revisit trigger:** Sirui's live review, a new child of a deck (its name appears on every ancestor's face automatically), or a face whose names wrap past three lines.

### October 18: glass cards, nested project decks, liquid glass and card-to-page entry

- **Hypothesis:** Sirui asked for glass cards and buttons with texture, a slight 3D lean and a springy press; a hierarchical projects page (graphics experiments under the 3D home under the website revamp); liquid glass that splits and re-merges; a more dynamic card expansion that carries into the page; and a blog with a traditional and a modern layout. One material, one set of springs and one entry transition should make all of these read as the same object family, and nesting should let the projects page show its research first without losing the playful work.
- **Route:** `/projects/` (glass cards, decks, trail, `#deck/<slug>`), every project page with a `parent` (trail, "Inside this project", sibling navigation), `/blog/` (list and cards), posts and publication context pages (entry transition), glass buttons on project pages.
- **Reference:** Apple's Liquid Glass (WWDC 2025) and the iOS segmented control for the drop that pools under a choice; vibrancy (a surface tinted by what is behind it) from Apple's materials; the classic SVG goo filter (blur, then an alpha threshold) for drops that merge and split; IKEA's PS 2026 collection story, already credited, for opening in place; the WICG cross-document view transitions explainer for shared elements between pages.
- **Licensing:** Original site-owned Liquid, Sass and JavaScript. No assets, code or brand identity imported. The grain is an SVG `feTurbulence` tile drawn by the browser.
- **Visitor benefit:** Research stays the first group; the site experiments become one deck (the website revamp) that opens in place into its eleven projects, the 3D home opens into the Graphics Lab, and the lab into its experiments grouped by system, with a trail that names each level and walks back up. Cards and buttons answer the pointer and the press. A card grows into its page, and the page lands back on its card. The blog keeps its list and offers cards that group notes by kind, stack each series and light the notes that share a topic.
- **Budget:** Glass on cards uses the card's own already-loaded teaser (no new requests); `backdrop-filter` only on small controls and the sticky trail. Reduced motion and automation see still, complete states (no lean, no press, no drop travel, instant level changes); reduced transparency and more contrast get solid surfaces; forced colors get system colours. The refraction lens is Chromium-only behind the existing `data-liquid-glass` brand check. Figures and thumbnails keep their original colour in every state: grain, sheen and highlight sit beneath the card's content.
- **Status:** `implemented` on `agent/glass` for coordinator review.
- **Evidence:** Checkpoint of the projects index, the revamp, 3D home, Graphics Lab and light-paths pages, the blog index and a post, publications and a publication context page at 1440, 1280, 768 and 390 in light and dark (36 of 36), plus Playwright videos of hover, press, expansion (desktop and phone), drill-down, the blog toggle and card-to-page entry. Text on rendered glass was measured against WCAG AA in all four themes. At 4x CPU, desktop scrolling with glass matched solid cards (median frame 16.7 ms); phones showed more long frames with the blurred teaser, so it is off below 768 px; opening the revamp deck costs about 0.2 to 0.3 s of script and 0.5 to 0.9 s to its second frame. A card's or deck's one scroll rides its own spring and lands as its animations settle (the card test passes 32 of 32 repeats across the four widths and 6 of 6 at 4x CPU). Deck sheets stay inside the page at every width, and the deploy's PurgeCSS keeps every glass, deck, blog and entry selector.
- **Sirui decision:** Pending: the groupings (P, La Jolla and OpenAI Build Week sit under the revamp; the 3D home holds the Graphics Lab), the blog series in `_data/blog_series.yml` and the strength of the vibrancy and grain. Whether the deck should open by default on wide screens was settled by Sirui's October 19 question (the entry above): it does.
- **Revisit trigger:** Sirui's live review, a new site experiment (it needs a `parent`), or a report that a deck hides work a visitor was looking for.

### October 16–18: one motion language, a grabbable duh, springier cards and a coffee ensō

- **Hypothesis:** Four of Sirui's notes share a cause: the older motion and interaction pieces had each grown their own easing, timing and edge cases. One set of damped springs, used by CSS and scripts alike, with the 3D home's loading sketch as the quality bar, should make duh dependable, the project cards calm, page arrivals coherent, and the desk's coffee stain charming instead of grimy.
- **Route:** Every page with duh; `/projects/` and the IKEA case study (cards); sitewide reveals, cross-page transitions, late images and the theme menu; the homepage desk (coffee stain); the 3D home's loading hand-off (easing only).
- **Reference:** Apple's spring parameters (damping ratio and period, WWDC23), already used by `_sass/_springs.scss`; the loading sketch's damped strokes and carried breath (studio log card 32); Deegan et al. (Nature 1997) for coffee drying darker at the rim; the Zen ensō as a one-stroke, open brush circle.
- **Licensing:** Original site-owned code and procedural art. No assets, code or brand identity imported.
- **Visitor benefit:** duh can always be picked up again, wherever it lands, and no longer strands itself on a card or the 3D canvas. An opened card stays in its own row, moves without crossing or squeezing, keeps the reader's place and offers a close button where the plus was. Content, pages and late pictures arrive the same gentle way, and a theme pick spreads its light from the chosen option. The coffee mark peeks from beneath the slips as a brushed ring, sometimes with a heart, and never crosses their words.
- **Budget:** Reduced motion and automation see still, complete states everywhere (instant layouts, no draw-in, no theme reveal, no image fade). No new dependencies. The spring module is about 3 KB; the cards and reveals hand elements their own transitions back once settled.
- **Status:** `implemented` on `agent/ux` for coordinator review.
- **Evidence:** Before/after captures under `.jekyll-cache/visual-qa/ux-duh/`, `ux-cards/`, `ux-coffee/` and `ux-motion/`; duh's project-card and 3D-home drop cases on desktop and phone; the cards' public and legacy cases (Chromium and WebKit); `test/site-motion.test.mjs` tying the CSS curves to the module; the coffee ensō's layering, mask and draw-in case.
- **Sirui decision:** Pending: the ensō's look (and whether the heart stays), the theme reveal, and the card motion's feel on the live site. 2026-10-19: the ensō read heavy and rigid; it became a light dried coffee ring that dries in once (studio log card P3).
- **Revisit trigger:** Sirui's live review, any report that duh blocks a click it should not, or a route where the shared springs read as sluggish.

October 23 continuation: the theme's circular reveal became a soft water outline sampled on the same gentle spring.
Rapid picks keep the last choice, and reduced motion remains immediate. Card/deck story text now stays visible through
the layout change, headings keep their baseline, and runtime deck fan/fold rotations are removed. Desktop and phone
midpoint captures and interruption checks live under `.jekyll-cache/visual-qa/todo-motion/`. This is implementation
evidence, not a visitor study or a final taste decision. The later October 23 integration also implements the liquid
theme-stop indicator, shared-axis navigation and bounded card-close ink study. Their behavior, accessibility limits and
verification are recorded in the [integrated checklist](october-2026-handoff.md#october-23-integrated-continuation).

### October 12–13: the "awesome, not lamer" studio pass

- **Hypothesis:** Sirui asked for more craft in motion, interaction and rendering, informed by Anime.js, Motion Sites, Showreel Design, React Bits, Aceternity UI and Uiverse. Each move below tests whether one physical or cinematic idea makes a specific page clearer or more delightful without costing reading, speed or accessibility.
- **Route:** `/projects/website-revamp/` (scroll-driven laptop), sitewide buttons and menus (springs), `/projects/` below 768 px (one-row carousel), every page with duh (a soft-body preview, since removed), `/projects/hci-spooder-man/` (Spider-Verse print), the navigation bar (a liquid-glass lip, Chromium only), the 3D home (look-lab previews: `?tone=`, `&bloom=1`, `&sheen=1`) and footer coast (render cost).
- **Reference:** Aceternity's "MacBook scroll" and Uiverse-style micro-interactions as principles only; Apple's spring parameters (WWDC23); XPBD and shape matching for duh (Macklin et al. 2016; Müller et al. 2005); Sony Imageworks' _Spider-Verse_ talks (SIGGRAPH 2019) for plates, Ben-Day dots and animating on twos. Each move has a studio card in `docs/studio-log-2026-10.md`.
- **Licensing:** All code is original and site-owned. React Bits (MIT + Commons Clause), Aceternity (proprietary) and Motion Sites (paid) were studied, not copied; no component code, assets or brand identity were imported.
- **Visitor benefit:** A before/after that happens as you scroll; buttons that answer a press; a phone row that shows there is more; a softer duh; a gallery that prints in like a comic panel; a steadier 3D home.
- **Budget:** Reduced motion keeps a still, complete state everywhere (open laptop with a toggle, instant slide swaps, classic duh motion limits). No new dependencies, no scroll hijacking, no ambient loops. Render-cost changes must change 0 pixels in seeded, paused-clock captures.
- **Status:** `implemented` for the laptop, springs, carousel, Spider-Verse print, glass lip, render-cost changes and the 3D home's look (ACES, bloom on lights, fabric sheen); `removed` for the soft duh body, whose shading moved to the classic body.
- **Evidence:** Studio cards 11–20 record the numbers and failures; the look-lab contact sheet is `.jekyll-cache/visual-qa/look-lab-2026-10-13/look-lab-sheet.png`; route checkpoints passed at the four standard viewports, and the scene groups passed before each render change shipped.
- **Sirui decision (2026-10-13):** Keep classic duh and remove the soft body, keeping what worked; keep the glass lip; "you decide the best" for the 3D look, so ACES with bloom at 1.6 and fabric sheen shipped.
- **Revisit trigger:** Sirui's review of the soft duh A/B, or any page where one of these moves competes with reading.

### Queued after the October studio pass

- **Hypothesis:** Each idea below was scoped during the October 12–13 pass and stopped for a stated reason, so the next pass can start from evidence instead of from scratch.
- **Route:** As listed per item.
- **Reference:** `docs/studio-log-2026-10.md` cards 11–29 and the look-lab sheet.
- **Licensing:** Original work only; Three.js r164 add-ons (MIT) where noted.
- **Visitor benefit:** As listed per item.
- **Budget:** Render-cost changes must change 0 pixels in seeded captures; look changes need Sirui's A/B pick; motion needs a still, complete reduced-motion state.
- **Status:** `implemented` for Pause motion, the sun arc, startup fix, hair highlights, shoreline and sidenotes; the FFT ocean, frozen photo and final October 23 moving TAA are opt-in experiments; `removed` for static-mesh merging; the remaining look changes stay `deferred`.
- **Evidence:** Items:
  - _Global "Pause motion"_ and _the sun-arc time-of-day control:_ shipped 2026-10-13 (card 24).
  - _First-frame uploads:_ measured, and uploads were not the cause; the long tasks were the page's thread starved by up to 21 parallel shader compiles. Compiles now wait for half the cores; longest startup task 658 → 209 ms (card 26).
  - _Draw submission:_ static-mesh merging does not apply (12 of 390 drawn meshes are static, opaque and share a material; 3 draws saved). The onsen solver now runs only where the pool can be seen (about 2 ms a frame outside). Still open: a non-refracting onsen material for the coast view (the 407-draw refraction copy) or dropping sub-pixel objects (about 180 draws); both change pixels slightly (card 29).
  - _Footer coast contact shadows:_ the footer still uses the legacy full-image SSAO pass; replacing it changes pixels, so it needs a matched A/B.
  - _Ocean:_ the default view now has swash, a travelling broken front, shallows that show the sand, and lit foam (card 28); crest glow and sun glitter still need back light the default camera rarely sees, and the October 23 opt-in FFT ocean is now implemented with shared CPU/GPU height, clock, reflections and wildlife contacts. It remains an experiment, with no measured speed advantage claimed ([method and cost](../assets/js/home-scene/FFT-OCEAN.md)).
  - _Hair:_ Kajiya–Kay strand highlights on all five avatars, with geometric specular antialiasing at the hairline (card 27).
  - _Temporal antialiasing:_ the original October 13 decision declined it: a quarter-pixel shift changed the image by 1.2/255 on average under 4× multisampling; 8× cost about 3 ms of GPU time for no visible gain; TAA without per-object motion vectors would ghost on moving surfaces (card 29). The final October 23 [moving study](../assets/js/home-scene/TEMPORAL-AA.md) adds actual motion history and rejection, with independent current-pose references and a failing disabled-depth control. It remains opt-in and does not retroactively alter those earlier measurements.
  - _Sidenotes:_ implemented October 23 for the three real references in [When the website talks back](../_posts/2026-10-23-when-the-website-talks-back.md), preserving original endnote nodes, native links, phone/no-JS and print behavior. Other pages opt in only when they have real notes.
- **Sirui decision (2026-10-13):** "Last three sgtm, you can do those for me" (ocean, hair highlights and smoother edges; further speedups; the local test-suite gap).
- **Revisit trigger:** The former per-object motion/disocclusion/moving-frame gate is met for the opt-in TAA study. A wider default needs matched real-house edge/lighting/device evidence within its cost budget; the frozen-photo alternative stays separate. A measured outside-frame-rate complaint can reopen the refraction copy or sub-pixel culling; future real footnotes can use the existing sidenote implementation.

### October 6: Build Rhythm concept A

- **Hypothesis:** Keeping accumulated history visible while one year changes below makes the long arc and its daily rhythm easier to read together.
- **Route:** `/github-activity/` only. Homepage, private 3D work, and the profile graphic remain outside this refinement.
- **Reference:** Sirui selected concept A and requested greater restraint and careful transitions. The cloud refinement's supplied text specifies one charcoal panel, a lighter 48 px total, a 2 px orange line, 32 px padding, sparse axes, and one divider. The specification ZIP could not be installed by the current supported Library helper because Windows lacks its required extended-attribute operation; the explicitly authorized text fallback supplies the design contract.
- **Licensing:** Original site-owned Liquid, Sass, calendar geometry, and interaction code. Existing typeface, source snapshot, assets, and credits remain.
- **Visitor benefit:** Compare the full 2017–2026 arc with an independently selected detail year. From/To and All years rebase the headline and cumulative line together; Daily/Weekly replace the same lower slot. Two half-year blocks keep the mobile calendar legible. Exact keyboard, touch, and table readings preserve evidence limits.
- **Budget:** Preserve all source dates and Personal-only counts. No curve beyond September 28, 2026; verified zero differs from missing evidence. Controls and color take 160 ms; date-keyed geometry takes 220 ms, retargeting from the last painted frame. Text updates atomically. No counting, entrance draw, fades, cascades, bounce, extra card, or secondary orange callout. Reduced motion is immediate. Hit testing uses painted marks.
- **Status:** `implemented`; scoped local acceptance passed in the existing isolated checkout based on `1b0d0ed`.
- **Evidence:** The verified unchanged source contains 3,316 recorded dates and 20,793 commits from August 31, 2017 through September 28, 2026. Acceptance passes 27 Node tests, 163 aggregate Python checks, 20 Chromium/WebKit contracts including interrupted transitions and painted-mark hit testing, and 16 route/theme states across the four standard viewports. The production `/al-folio` build, deployment CSS purge, publication-output validator, style contract, Prettier, and override audit pass. Actual desktop and mobile pixels were reviewed; exact ranges rebase to 19,473 for 2026 and 751 for 2024–2025. Source and pixel evidence belongs in `.jekyll-cache/visual-qa/build-rhythm-concept-a-20261006/`. All six original checkouts and private 3D paths remain unchanged; the required manual Scholar refresh changes only the paired freshness dates, with the previous snapshots retained.
- **Sirui decision:** Implement selected concept A, verify desktop/mobile and interrupted interactions, then publish only scoped tested website work. Private 3D changes remain excluded.
- **Revisit trigger:** Sirui's rendered review, a regression in exact-date interaction, or a fresh validated Personal source snapshot.

### October 5: research sequence and one Build Rhythm stage

- **Hypothesis:** Fully legible thesis copy and a wider editorial grid connect thesis → full focus → selected publications. Compact updates follow that research sequence. One bounded chart gives the build history a clear hierarchy while the same plotting surface changes between History, Daily, Weekly, and Cumulative.
- **Route:** `/` and `/github-activity/`; the GitHub profile graphic is a separate public repository and remains a proposal.
- **Reference:** Sirui's October 5 ordering and repetition corrections, the supplied OpenAI Token activity screenshots, and the supplied Connect alignment screenshot. The screenshots establish presentation principles. Existing research copy and source-calendar evidence remain authoritative. Native Library reads resolved both latest references; the current unmodified materialization helper stopped at unavailable Windows `os.setxattr`, so the chart correction uses the coordinator's pixel-grounded critique and alignment uses a fresh rendered baseline. No transfer adapter or held package was used. The later supplied `libfile_70813c4264808191ba603270fa54a208` screenshot shows Atlas Data Cleaning, so it is excluded from chart styling.
- **Licensing:** Original Liquid, styles, calendar aggregation, and animation code. No reference code, screenshots, fonts, or brand assets are incorporated. Existing authored content, assets, links, and source credits remain.
- **Visitor benefit:** Read the thesis without scroll-controlled word opacity; see the complete focus before research evidence; scan three dated updates below the papers. Inspect all recorded years, choose start and end years independently from the view, and change how the same plot reads. Exact keyboard/touch inspection and a native data disclosure distinguish verified zero from absent evidence. The Connect heading belongs to its text column, bringing the adjacent miniature up without changing its camera or geometry.
- **Budget:** Preserve the 2D/3D scene, every private checkpoint, and source privacy. One metric is reported Personal total commits; authored commits are a subset exposed in the exact-value table. Intern work is not added to this chart. Keep source author-date labels and Pacific completion dates. History and Daily reserve 54 annual weekly columns. Weekly and Cumulative span the selected years continuously, count boundary dates once, and stop recorded values at the exact last verified date. Cumulative shows lifetime recorded totals, with range additions and earlier carry-in labeled separately. One summary, context sentence, inspector, and legend serve the four views. Changing the range or choosing All years retains the view; Daily keeps one focus year within the range. User-triggered transitions take 240 ms, cancel stale frames, and settle immediately with reduced motion or when hidden/offscreen. Scope changes crossfade. Use one chart tab stop plus native controls. The plot frame stays 320 px on desktop and 290 px on small screens.
- **Status:** Published as `1b0d0ed`; its chart presentation is superseded by the selected October 6 concept A refinement. The isolated shipping-base branch uses hero → thesis → full focus → selected papers → compact updates → students → contact. The original full focus component and `#focus` anchor appear once. History initially shows 2017–2026; selecting a year row or week opens Daily in the same stage. Start/end-year controls support single-year and multi-year ranges in every view. All years retains Cumulative, which draws one continuous daily path for 2017-2026. Weekly bars and the cumulative line replace the marks inside that stage.
- **Evidence:** All earlier prototypes, review screenshots, and reports remain under `.jekyll-cache/visual-qa/`. The reviewed 15-file candidate patch and all seven checkout snapshots are preserved under `homepage-rhythm-single-surface-20261005/` before this correction. The calendar model has 19 passing tests, including selected-range conservation and exact year-end accumulation, for 3,316 dates, 475 canonical Sunday weeks, 20,793 recorded commits, 19,473 in 2026, and 1,320 carried in. The updated Python suite has 163 passing checks. Production `/al-folio` builds, publication-output validation, and the override audit pass. The first iteration was published as `c27bbc7`; its Visual Regression run ended with 39 passing jobs and two test failures. The follow-up repairs a stale manual-scroll direction and waits for both lazy print images to select and load their actual sources before a single decode. New range source/build evidence belongs in `ci-test-followup-20261005/`; rendered acceptance and terminal CI remain required before describing this iteration as verified.
- **Sirui decision:** Publish these scoped updates once desktop/mobile verification passes (October 5 explicit instruction). Private 3D performance work and held packages remain excluded.
- **Revisit trigger:** Sirui's review or a fresh upstream Personal snapshot. The verified [public profile source](https://github.com/DylanTao/DylanTao/blob/main/docs/github-activity.json) still ends September 28; validation/import does not make it a fresh October count.

### October 1 away review: a compact research reading list

- **Hypothesis:** Three short paper entries with a reason to open each will orient homepage readers faster than a full bibliography with many equal resource buttons.
- **Route:** `/design-lab/#papers`, within the published design notebook. The homepage bibliography remains its existing selected-paper view.
- **Reference:** [071 Palette Studio](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/071-palette-studio.html), for clearly labeled choices that can be compared at a glance.
- **Licensing:** Original Liquid/CSS, existing publication guides and canonical role labels. No imported reference code or assets.
- **Visitor benefit:** DesignWeaver, HotSpot and Physion lead with their reading purpose. The workshop paper remains in the full bibliography and chronological updates.
- **Budget:** No new runtime, media, motion, or citation totals. Every paper retains its authoritative authors and resource links in the bibliography; this preview is a routing summary.
- **Status:** `kept` as the notebook reading list after October 3 screenshot review.
- **Evidence:** Eight light/dark viewport states at 1440×1000, 1280×800, 768×1024 and 390×1000; three nonempty canonical purpose/role rows and 44-pixel links, zero overflow, broken images or runtime errors. Actual HTML captures are under `.jekyll-cache/visual-qa/october-design-previews-away/`.
- **Sirui decision:** On October 3, approved all four screenshot-reviewed pages for publication, then required removal of draft framing and careful integration. Keep the reading list in the notebook; no further homepage bibliography redesign is implied.
- **Revisit trigger:** A changed paper selection or a reading-purpose/role mismatch.

### October 1 away review: process and comparison case-study pages

- **Hypothesis:** A process beside its system diagram and a direct condition comparison will make DesignWeaver easier to inspect than figures separated from their explanation.
- **Route:** `/design-lab/case-process/` and `/design-lab/case-comparison/`, linked process/study notes beside the canonical DesignWeaver case study.
- **Reference:** [027 Paper Crane](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/027-origami-crane.html), for stages with clear actions; [040 Lemon Tart](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/040-lemon-tart-recipe.html), for method and supporting material; [056 Architectural Blueprint](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/056-architectural-blueprint.html), for drawings with notes; [071 Palette Studio](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/071-palette-studio.html), for labeled comparisons.
- **Licensing:** Original Liquid/SCSS with existing DesignWeaver research figures, captions and all six author credits. No reference code, screenshots, fonts or illustrations imported.
- **Visitor benefit:** Follow the four actions, compare the actual study conditions, and open the original image when a phone-size plot is too small.
- **Budget:** Static pages; native scrolling and links; whole scientific figures with original colors; existing time/theme tokens; no animation or new runtime dependency. Keep survey ratings distinct from objective prompt or semantic-diversity measures.
- **Status:** `kept` as two published reading paths, preserving their approved layouts and whole figures.
- **Evidence:** The [case-preview record](case-study-previews-2026-10-01.md) documents actual desktop/phone captures, four-size light/dark checks, original-image links, keyboard access, no-JavaScript rendering and measurement boundaries. Visitor comprehension has not been measured.
- **Sirui decision:** Approved both layouts on October 3 and requested publication polish. Remove concept labels and reviewer prompts; add reciprocal notebook/case-study links. The canonical case study remains the primary research record.
- **Revisit trigger:** A mismatch between a margin claim and its adjacent figure, or a future explicit request to combine the reading paths.

### October 1 away review: La Jolla process comparison

- **Hypothesis:** Keeping the reconstructed shape beside the production miniature will clarify which coastal mass was recovered and which architecture was deliberately authored.
- **Route:** `/design-lab/coastal-process/`, linked from the La Jolla case study and design notebook. The interactive miniature stays in the canonical case.
- **Reference:** [063 Skyward](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/063-history-of-flight.html), for an artifact and consequence at each stage; [039 Galerie Nocturne](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/039-virtual-gallery.html), for whole artifacts with adjacent interpretation; the linked Feishu V14 recreation in the checkpoint note, for explanation tied to visible state.
- **Licensing:** Original page/styles with four existing owned assets, original architecture/village references, OpenStreetMap attribution and retained Hunyuan license credit. No reference assets or code copied.
- **Visitor benefit:** Inspect the reconstruction and deliberate modeling decision together, rather than returning across a long case study.
- **Budget:** Four complete existing WebPs totaling about 740 KiB, lazy reconstruction/poster loading, static HTML and native original/source links; no new scene instance or JavaScript. Responsive derivatives can be considered if accepted.
- **Status:** `kept` as published process notes after October 3 screenshot review.
- **Evidence:** The [G checkpoint](coastal-process-preview-2026-10-01.md) records eight viewport/theme states, actual desktop/phone renders, keyboard/license/original-image checks, no-JavaScript rendering and the production baseurl build. Viewpoints and artistic distances differ; this is qualitative process evidence.
- **Sirui decision:** Approved the layout on October 3 and required removal of review framing before publication. Preserve generated/reconstructed/authored labels, license/source credit and the qualitative-comparison limit.
- **Revisit trigger:** A provenance label that conflates reconstruction and authored geometry or a changed production model.

### October 1 working previews: selected work and a quieter conversation note

- **Hypothesis:** A larger original figure beside a short explanation lets a visitor inspect the strongest work earlier; a small margin photograph or text acknowledgement can connect the thesis to people without making one encounter dominate it.
- **Route:** `/design-lab/`, now a design notebook linked from the Website Revamp story. Preserve selected work, the small margin photograph, research thread, updates and reading links; retire the duplicate text-only comparison from the published page.
- **Reference:** [087's artifact and process relationship](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/087-sketchbook-portfolio.html), [008's editorial figure and margin-note relationship](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/008-lighthouse-longform.html), and its two versions inspected in the [unified collection](https://zcnofdpgpxud.feishuapp.com/app/app_17exzr8eka4/). Keep this site's Inter, ordinary scrolling, and theme tokens.
- **Licensing:** Original markup and styles around existing Sirui figures, approved copy, and the already-public Don Norman photograph. No reference code, imagery, fonts, or video imported. The displayed design principle is explicitly Sirui's words.
- **Visitor benefit:** Inspect the original DesignWeaver interface at a useful size, then follow a direct case-study link; understand that the thesis develops through work with Steven P. Dow and conversations with Don Norman and many others.
- **Budget:** No new runtime dependencies or motion. Whole, uncropped research figures with declared dimensions. Native links, theme-aware surfaces, readable mobile stacking, no horizontal overflow. Supplementary notes keep `noindex, nofollow` and search/sitemap exclusions so canonical research pages remain primary; ordinary site links make the notebook discoverable.
- **Status:** `kept`. Selected-work, shared-credit and the small margin photograph are integrated; review labels, repeated alternatives and workbench instructions are removed for publication.
- **Evidence:** Original desktop renders and the responsive report live under `.jekyll-cache/visual-qa/october-design-previews-revised/`. The [preview handoff](design-previews-2026-10-01.md) records sources and comparisons. These establish rendered behavior, not measured visitor comprehension.
- **Sirui decision:** Requested ongoing implementation and concrete renders. Declined the workshop paper's selected-work prominence and the Don-dominant framing; requested broader credit, then chose B1's small margin photograph. Integrated B1 after that choice.
- **Revisit trigger:** Revised wording or whether the small photograph still gives one person disproportionate emphasis.

### October 1 quiet updates and contextual record caption

- **Hypothesis:** A dated reading list avoids empty equal-height cards and truncated announcements; a caption tied to the visible record avoids labeling an ordinary portrait with a song title.
- **Route:** Existing homepage updates and 2D portrait/record; preview C shows the same updates treatment.
- **Reference:** [003's aligned reading structure](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/003-swiss-poster-machine.html). The record refinement follows the existing 057/V07 causal-state work rather than adding another control layer.
- **Licensing:** Original styles and interaction changes; existing announcement content, dates, record metadata, and sources are preserved.
- **Visitor benefit:** Read complete news entries and understand which artwork a source link identifies. The source remains reachable as keyboard focus moves from the disc into its caption.
- **Budget:** Preserve native disc controls, shared 2D/3D state, stable caption space, accessible focus, reduced motion, and offscreen suspension. No new controls or dependencies.
- **Status:** `implemented` locally; visual review remains open.
- **Evidence:** Comparable work/update captures, the responsive preview report, and the existing on-disc interaction case with caption focus/return checks. See the [preview handoff](design-previews-2026-10-01.md).
- **Sirui decision:** Authorized the next refinement pass and asked to judge concrete renders. Preview C is available for keep/revise/remove feedback.
- **Revisit trigger:** Sirui's response to C or a record input path that loses its source link or leaves a stale caption.

### Reading roles across the public site

- **Hypothesis:** A consistent title hierarchy, comfortable prose measure, and compact utility metadata let readers find work and scan notes sooner.
- **Route:** Blog and project indexes, CV, publications, and the What Happened and Why? case study; review the remaining public routes for shared regressions.
- **Reference:** [008 editorial composition](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/008-lighthouse-longform.html), [087 process beside artifacts](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/087-sketchbook-portfolio.html), and the [current unified effect collection](https://zcnofdpgpxud.feishuapp.com/app/app_17exzr8eka4/). Study spatial relationships and causal feedback while retaining this site's Inter roles and theme tokens.
- **Licensing:** Original site changes; no reference code, fonts, illustrations, audio, or screenshots copied into public pages.
- **Visitor benefit:** Distinguish a page title from a list entry, read the research without overly long lines, reach papers sooner, and keep captions clear of P.
- **Budget:** Preserve research meaning, signature copy, scientific figure pixels, publication status, the requested rejection badges, and exact XP. Native scrolling, immediately readable prose, complete figures, keyboard paths, and four viewport/theme checks.
- **Status:** `implemented` locally; title roles, archive navigation, the publications opening, the trace-paper reading spread, announcement titles, and P's caption clearance are integrated on `main`.
- **Evidence:** The [October 1 review](design-review-2026-10-01.md) records 54 inspected HTML targets, desktop/phone comparisons, explicit four-viewport light/dark checkpoints, and keyboard/interaction checks. Every published note, local project, paper context, and announcement received individual inspection. Repeated archive filters were sampled. Visitor comprehension remains unmeasured.
- **Sirui decision:** Requested a whole-site visual review and improvements informed by both collections. Final visual taste remains reviewable; visitor benefit has not been measured in a study.
- **Revisit trigger:** The integrated before/after review or a new public route that breaks the reading roles.

### La Jolla home: geometry and physical relationships

- **Hypothesis:** More credible adult proportions, hollow and rounded everyday objects, recognizable coastal geology, and consistent contact and light make the inhabited room convincing at its actual homepage size.
- **Route:** Existing Realistic coastal home and the 2D vinyl mechanism, with close-up authoring renders used to inspect details.
- **Reference:** [057 fixed light and vinyl mechanics](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/057-vinyl-listening-room.html), [093 constrained mechanical contact](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/093-strandbeest-walker.html), [096 coherent architectural light and material](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/096-concrete-monolith.html), and [V07 continuous interaction](https://zcnofdpgpxud.feishuapp.com/app/app_17exzr8eka4/#v07-ui-morph). Select primary graphics research after inspecting the existing analytic water, reflections, and contact-shadow implementation; document actual equations and approximations, rather than declaring a renderer state of the art.
- **Licensing:** Original Blender geometry and shader/dynamics implementations around the existing licensed Three.js runtime. Record research sources near the implementation; no reference models, illustrations, textures, or audio imported.
- **Visitor benefit:** Read a human action, understand the record mechanism, and recognize the room as part of a continuous La Jolla cliff and Pacific environment.
- **Budget:** Preserve the five adult male identities, long swept-back hair and glasses, shared record state, automatic routine, original capybara wall print, contact anchors, 2D default, native scroll, and graphics-failure alternatives. Bound asset size and rendering cost with measured evidence. Alternate public art directions remain deferred.
- **Status:** `implemented` locally; original model refinements and the paper-informed water, light, reflection, and record mechanics are integrated on `main`.
- **Evidence:** The [October 1 review](design-review-2026-10-01.md), [physical methods](../assets/js/home-scene/PHYSICS.md), and [model comparisons](evidence/coastal-models-2026-10-01/README.md) record source measurements, actual browser views, visible water/orbit/zoom changes, interruption and suspension checks, reduced-motion and graphics-failure alternatives, and measured asset/frame costs.
- **Sirui decision:** Requested parallel improvement of the room, vinyl, objects, human figure, environment, and customized paper-informed physical techniques. No scientific validation or universal SOTA claim follows from that request.
- **Revisit trigger:** The integrated geometry/material review, a remaining contact or silhouette defect, or a measured performance regression.

### Tactile record and continuous interaction states

- **Hypothesis:** Better light, mechanical cause and effect, and a readable record caption make the existing meme spinner more understandable and personal without enlarging the hero.
- **Route:** Homepage 2D record first; existing project expansion only after a successful bounded state experiment.
- **Reference:** [057 Vinyl Listening Room](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/057-vinyl-listening-room.html), [V07 source](https://youmind.com/video-prompts/ui-morphing-motion-template-11361), and [050 micro-interactions](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/050-loader-atelier.html). Detailed critique in the [September 29 study](design-study-2026-09-29.md).
- **Licensing:** Principles only; no reference code, audio or assets copied. Implement with site-owned controls and the current licensed renderer. Any later reuse requires a source-specific license check.
- **Visitor benefit:** Understand the selected record, its source and the result of an action while retaining a playful physical object.
- **Budget:** Current hero footprint and shared 2D/3D state; no new rendering engine, autoplay audio, fake audio meters or progress, or continuous decorative loops. Stationary accessible controls, interruptible motion, reduced-motion still state and offscreen suspension.
- **Status:** `implemented`; release checks and rendered comparison are recorded in the study.
- **Evidence:** Desktop and phone captures reviewed after iteration. Four-viewport checks verify fixed controls, continuous pause/resume, keyboard order, reduced motion and offscreen suspension. The record is a visual spinner; visitor benefit remains a hypothesis.
- **Sirui decision:** September 29: named V07 and 057 as promising, then requested completion, iteration and publication of all planned refinements. Visitor benefit remains a hypothesis.
- **Revisit trigger:** The next record refinement; compare material-only and material-plus-motion versions at the actual homepage size.

### Artifact-and-decision reading spreads

- **Hypothesis:** A real artifact paired with a short note about the decision it informed makes research thinking clearer and uses wide-screen space meaningfully.
- **Route:** One existing turning point in DesignWeaver or Website Revamp before wider reuse.
- **Reference:** [008 editorial layout](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/008-lighthouse-longform.html), [087 sketchbook process](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/087-sketchbook-portfolio.html), and [003 hierarchy](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/003-swiss-poster-machine.html); [study](design-study-2026-09-29.md).
- **Licensing:** Original layout around existing credited artifacts. No copied illustrations, fake manuscript material or replacement research figures.
- **Visitor benefit:** See what changed and why, with evidence adjacent to the explanation.
- **Budget:** Existing typography and theme tokens, immediately readable prose, complete figures, native scrolling. A short side note on wide screens becomes inline on phones. Enhance the current lens/comparison treatment instead of adding duplicate panels.
- **Status:** `implemented` in DesignWeaver; complete figure and three documented mechanism notes.
- **Evidence:** Complete figure and notes reviewed at desktop and phone sizes. The first composition squeezed the figure, so the final spread uses the wider desktop canvas and stacks on small screens. Four-viewport checks verify complete, unfiltered imagery and no overflow.
- **Sirui decision:** September 29: requested completion, iteration and publication of the proposed refinements. Final visual taste remains open to his review.
- **Revisit trigger:** A case-study refinement with a documented turning point and inspectable source artifact.

### A quiet key to the La Jolla miniature

- **Hypothesis:** Linking an accessible place list to selected geometry helps visitors understand the miniature and its personal meaning.
- **Route:** A little La Jolla project page first, without adding permanent controls to the shared footer.
- **Reference:** [056 drawing and key](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/056-architectural-blueprint.html); [study](design-study-2026-09-29.md).
- **Licensing:** Existing original geometry and place provenance; no reference blueprint or invented survey data.
- **Visitor benefit:** Identify a landmark, see the corresponding building group, and read a concise source-backed or personal note.
- **Budget:** One selected place at a time, touch and keyboard equivalents, ordinary text/link fallback, clear reset, and no extra renderer. Geometry must be recognizable independently of labels. Preserve the authored-collage boundary and the deferred status of alternate home rendering styles.
- **Status:** `implemented` on the La Jolla project; four source-backed places, actual geometry emphasis, native fallback and reset.
- **Evidence:** All four names select actual building groups without changing the orbit. Desktop and phone captures reviewed; four-viewport selection and unavailable-WebGL checks pass. A key alone does not establish architectural or geographic accuracy.
- **Sirui decision:** September 29: requested completion and publication after the study. The scene remains an authored place collage; visual taste remains reviewable.
- **Revisit trigger:** The next review of the miniature's project page, after architecture and placement are convincing.

### Authored reading starts in Paper Constellation

- **Hypothesis:** One or two short reading routes help a newcomer choose a first paper and understand its relationship to a second.
- **Route:** Optional Paper Constellation view on publications; authoritative list stays default.
- **Reference:** [036 selected network route](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/036-transit-map.html); [study](design-study-2026-09-29.md).
- **Licensing:** Original UI using the existing constellation data; no transit artwork or simulation copied.
- **Visitor benefit:** A meaningful starting point and an explanation of the next connection.
- **Budget:** Reuse existing graph/trail emphasis, preserve extension versus bridge semantics, and exclude anonymous future work. Compare against a plain two-link note before adding controls. No force simulation, animated trains or invented journey metrics.
- **Status:** `implemented`; two ordered pairs reuse the existing graph and direct publication routes.
- **Evidence:** Two authored pairs preserve direct paper links, with the thematic bridge distinguished from a benchmark extension. Four-viewport interaction checks verify disclosure, graph emphasis and filter interruption. Phone capture reviewed.
- **Sirui decision:** September 29: requested completion and publication of the study's refinements. Visitor benefit remains a hypothesis.
- **Revisit trigger:** A newcomer cannot choose where to start from the existing publication orientation.

### A shared print treatment for original personal illustrations

- **Hypothesis:** A limited, coherent print treatment can connect a few original Fun illustrations without flattening the diversity of project evidence.
- **Route:** One original personal illustration or coastal postcard first.
- **Reference:** [049 Riso Lab](https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/049-riso-halftone-lab.html); [study](design-study-2026-09-29.md).
- **Licensing:** Original or licensed artwork only; no demo asset or runtime copied.
- **Visitor benefit:** A recognizable personal visual voice at thumbnail size.
- **Budget:** Static art, modest texture, existing color tokens and readable captions. No sitewide paper overlay, live print engine, grayscale-on-hover revival, or filters on research figures and photographs.
- **Status:** `implemented`; static framing on the existing coastal concept pair, with unfiltered images and original provenance.
- **Evidence:** Desktop composition reviewed; the original credited images stay complete and unfiltered. Responsive light/dark route checks pass. The earlier full-color project-thumbnail correction remains in force.
- **Sirui decision:** September 29: requested completion and publication of the study's refinements. Final art direction remains open to review.
- **Revisit trigger:** A new personal illustration needs art direction, followed by thumbnail-size light/dark review.

### La Jolla along the footer

- **Hypothesis:** A small landscape at the end of a reading route makes the site feel personal and situated without interrupting the research.
- **Route:** The shared human footer; no scene on AI profiles, redirects, or the secret globe.
- **Reference:** Sirui's four miniature-city footer screenshots and two annotated DIB photographs, supplied September 14, 2026.
- **Licensing:** Original Blender geometry, an actual Cycles fallback render, and the existing licensed Three.js/Draco closure. No source website models, screenshots, or building photographs are shipped. See [provenance](../artwork/la-jolla/PROVENANCE.md).
- **Visitor benefit:** Discover La Jolla's coast, courts, houses, and a recognizable DIB with a small personal third-floor light. Wider displays also reveal Geisel, Salk, Brockton Villa, La Valencia and the Children's Pool seawall; phones can pan to these places.
- **Budget:** Approximately 2 MB of combined compressed footer and miniature geometry, load near the footer, at most 30 fps, capped pixel density, system reduced motion and offscreen suspension, native scrolling, and static graphics-failure/reduced-motion alternatives.
- **Status:** Implemented locally for visual review. The buildings form an authored place collage above a sourced OSM atlas; the office light is not an occupancy feed.
- **Evidence:** [Footer brief](la-jolla-footer.md) and [captures/checks](evidence/la-jolla-footer/README.md).
- **Sirui decision:** Requested implementation of the miniature La Jolla direction. On September 28 he rejected generic trees as widescreen filler and requested recognizable local architecture, informed by map outlines, aerial views and photographs, while retaining a cozy feeling. He then rejected the evenly spaced landmark lineup: distinct names alone do not make a convincing place. The revision groups the campus, home and coastal village through varied setbacks, continuous bluffs, a recessed Cove, park paths and a seawall connected to land. Final visual taste remains open to his review.
- **Revisit trigger:** Sirui's review, an obstructed reading/footer control, or a measured loading/rendering regression.

### Approved A–F reading enhancements

- **Hypothesis:** Let readers inspect relevant research details and materials without scattering the explanation.
- **Route:** DesignWeaver (lens, resource folder, compact sticky explanation), selected inline project references (local preview), Fun thumbnails (chroma), Website Revamp (matched Connect comparison).
- **Reference:** Aceternity Lens, Link Preview, Sticky Scroll Reveal, Compare; React Bits Folder and Chroma Grid. Links and credit appear in the Website Revamp story.
- **Licensing:** Original Jekyll/CSS/JavaScript implementations; no React component code or bundled dependency copied.
- **Visitor benefit:** Inspect a detail, recognize a destination, find supplementary resources, and compare an actual changed view.
- **Budget:** Direct full-image/material links, keyboard focus and Escape, native disclosure/range controls, full-color touch/reduced-motion thumbnails, no forced scrolling.
- **Status:** `kept` except the Fun chroma effect, removed after Sirui's September 28 review because mixed grayscale and color thumbnails made the project index inconsistent.
- **Evidence:** `test/visual/reading-effects.spec.js` and [refinement captures](evidence/coastal-refinement-2026-09-14/README.md).
- **Sirui decision:** Explicitly approved A–F and this implementation plan.
- **Revisit trigger:** An effect obscures a figure, makes navigation harder, breaks keyboard/touch access, or lacks a truly comparable image pair.

### GPT-7 handoff: three genuinely different ways to render the same home

- **Hypothesis:** Architectural and Illustrated could add expressive interpretations once each has convincing form, lighting, mark-making, and motion of its own.
- **Route:** The homepage scene's private `?scene-lab=1` prototype, before any public controls return.
- **Reference:** Sirui's supplied three-style boards and graphic illustration references. The current Realistic home is the shared spatial reference.
- **Licensing:** Original Blender geometry and the existing licensed Three.js closure. Study visual principles; do not copy film assets or research figures into decoration.
- **Visitor benefit:** A meaningful change in feeling and visual explanation, worth the extra choice.
- **Budget:** Preserve the scene's loading, accessibility, responsive layout, album state, and automatic Pacific routine. No landscape image behind the home.
- **Status:** `deferred`, explicitly for a future GPT-7 attempt.
- **Evidence:** The September 12 live review found that the three treatments were too similar and the Realistic treatment worked best. The old comparative captures remain in `docs/evidence/coastal-home-refinement/`.
- **Sirui decision:** Focus current implementation on Realistic. Remove the public style picker; retain the two experiments only in the authoring lab.
- **Revisit trigger:** GPT-7 or a later explicit Sirui request, followed by a convincing same-camera comparison. A shader swap alone does not qualify.

### September 2026 research studio and inhabited home

- **Hypothesis:** Concrete selected work followed by a quieter research narrative improves first-glance understanding, while an inhabited coastal miniature communicates Sirui's personality.
- **Route:** Homepage, project index/case pages, blog index/posts, publications, CV, news, archives, and the existing experiment routes.
- **Reference:** Sirui's approved editorial/notebook board, six-room board, corrected male character studies, and real portrait.
- **Licensing:** Original Blender geometry and generated Pacific print; font and loader licenses recorded in `artwork/coastal-home/PROVENANCE.md`.
- **Visitor benefit:** Direct project entry, more comfortable reading, and a small world with recognizable activities and clear exploration controls.
- **Budget:** Initial scene payload under 4 MB compressed; lazy room/character loading, capped density, offscreen pause, 2D recovery, and reduced-motion poses.
- **Status:** `revised` and integrated locally on `main`; continued visual refinement follows Sirui's live review.
- **Evidence:** `docs/research-studio-implementation.md` and `docs/evidence/research-studio/`.
- **Sirui decision:** Implement the supplied plan (September 2026); visual quality remains reviewable.
- **Revisit trigger:** Sirui's visual review or a failed contact/performance/accessibility check.

### Pacific print: authored layers, depth mesh, and image-derived splats

- **Hypothesis:** A generated coastal drawing can gain useful parallax without becoming a heavy homepage dependency.
- **Route:** Separate local `artwork/coastal-home/splat-lab/`; excluded from Jekyll output.
- **Reference:** Spark's documented `imageSplats` API, pinned Spark 2.2.0 and Three.js r180.
- **Licensing:** Same original print and pinned open-source libraries; homepage remains on r164.
- **Visitor benefit:** Compare edge fidelity, holes, texture stretching, and frame cost from the same camera.
- **Budget:** Three authored layers, 25,600 mesh triangles, or a subsampled Gaussian field; no training or claim of recovered geometry.
- **Status:** `prototype`; findings in the implementation handoff.
- **Evidence:** Front and oblique captures plus runtime frame-rate samples.
- **Sirui decision:** Build an isolated experiment and report the tradeoff.
- **Revisit trigger:** A measured quality or performance advantage over simple textured geometry.

The entries below retain historical experiment context. Their old typography, numerical count-ups, single-room boundaries, and deferred GPT-6 status are superseded by the active September 2026 brief and heuristics.

## Historical Experiment Record

### The cinematic layer: scroll scenes, spotlight, and tilt

- **Hypothesis:** A reader understands a research project faster when the page walks them through its one figure step by step, and a project grid feels alive when the card under the pointer answers it. Scroll-driven scenes and pointer-aware surfaces can do both without taking control of scrolling.
- **Route:** Pages that declare `cinematic: true`: the projects index first (entrance stagger, section headings sliding in, a pointer spotlight and a few degrees of tilt over the card grid, a title that lingers as the page starts to move, a slow gradient field behind the page title) and the DesignWeaver case study (the hero copy scrolls away while the teaser stays; three steps take its place and a lens moves over the part of the figure each step describes; proof numbers count up once). Second slice: the homepage below the desk (a story thread that fills with scroll and lights the section being read, headings that drift slower than the page, a marker that sweeps the thesis question, staggered claim and update cards, counting build-ledger numbers) and a card-to-hero morph between the projects index and a case page. Third slice: the blog index as an editorial list (date column, hover hairline and title underline) and the publications page with papers first, the thread beside the year headings, and Scholar bars that grow into view.
- **Reference:** GSAP 3 with ScrollTrigger for choreography; CSS `position: sticky` for the stage so the scene also works without script; the site's own explain-the-page motion rules, now with bounded permissions for parallax, spotlight, and pinned scenes.
- **Licensing:** GSAP 3.15.0 core and ScrollTrigger vendored under the GSAP Standard License (free for any use since 3.13); provenance in `assets/vendor/gsap/3.15.0/NOTICE.md`.
- **Visitor benefit:** The figure is read in the order the research happened; the grid says "this is a thing you can open" before a click; nothing moves faster than reading and nothing loops quickly.
- **Budget:** About 117 KB of script before compression, loaded only on opted-in pages; no wheel or touch hijacking; every effect is a still page under reduced motion, without a fine pointer, or under automation (visual captures see the still page unless a run opts into `?cinematic=live`).
- **Status:** `prototype`; Sirui chose the cinematic tier and this first slice on 2026-09-05 and reviews the live result. Fourth slice (2026-09-05, after Sirui called the homepage scroll "a bit vanilla" and pointed at <https://pear.no/> as inspiration): the homepage Research Focus becomes a pinned scroll story (the sketch stays beside the three lens notes and the note in view picks the lens), the thesis paragraph arrives word by word with scroll, blog posts get staged reveals, and shallow parallax (Sirui asked for 视差滚动) separates the principle note from the thesis, the why-now framing from its claims, a case figure from its copy, and blog figures from their words, whole and uncropped. From pear.no the site borrows the idea of one pinned scene whose copy changes as the reader scrolls and of a statement that assembles itself on arrival, not its full-bleed illustrated world, serif display face, dark field, or labeled progress rail (the rail was already rejected as the side thread). Sirui's second look (2026-09-05): the pinned sketch now sits in its own sticky well, stops with its notes, and fills the viewport beside them under a 3:4 cap.
- **Evidence:** Runtime in `assets/js/cinematic.js`, styles in `_sass/_cinematic.scss`, the scene markup in `_projects/designweaver.md`, the wiring in `_includes/scripts.liquid` and `_layouts/page.liquid`; production build, Playwright probes with `?cinematic=live`, the project-card FLIP suite, and the projects and DesignWeaver checkpoints.
- **Sirui decision:** Direction approved 2026-09-05 ("be creative and wild and fun, make something great and iterate"). First review the same day: keep the projects index, the DesignWeaver scene, the homepage marker and count-ups, the blog rows, and the morph; drop the side threads, the gradient field behind page titles, the title drift, and the papers-first reorder ("the design modification you make should be meaningful and add value instead of confusion"); make the Research Focus sketch and the Paper Constellation more elegant instead.
- **Revisit trigger:** Sirui's review, any reader report of motion sickness or a stuck lens, a Lighthouse total-blocking-time regression on the projects index, or a GSAP release that changes the ScrollTrigger API.

### Generated imagery and a continuous homepage world (GPT-6 lane)

- **Hypothesis:** The homepage reads as a sequence of sections because only the desk at the top has a world. If the desk's horizon, paper, and coastal language continue down the page as a slow scroll-scrubbed backdrop, and posts and cards that have no image get one made for them, the site feels like one place rather than a template with a scene on top. Sirui named <https://pear.no/> as the reference on 2026-09-05: one illustrated world the reader scrolls through, imagery that changes with scroll, big statements with tiny mono labels.
- **Route:** Homepage below the desk first (desk-scene lane, since the world belongs to the scene); then blog thumbnails for posts without one (the index reserves a fixed 4:5 well), section art for Why now and Recruiting, and made images beside research figures on the cards, never in place of the real figure.
- **Reference:** pear.no for the continuous-world idea only; the site's own paper and coastal language from `docs/homepage-desk-scene-brief.md`; the bounded motion rules in `WEBSITE_DESIGN_HEURISTICS.md` (Motion).
- **Licensing:** Generated assets record prompt, model, date, and license here before they ship; nothing from pear.no is copied (no artwork, type, layout, or code). Any reference photo used for a generation must be owned or licensed.
- **Visitor benefit:** Orientation and mood: the page feels like one place, sections are easier to tell apart at a glance, and posts without an image stop looking like gaps in the blog index.
- **Budget:** Backdrop imagery must stay quieter than text (no reading surface loses contrast), load lazily below the fold, keep the LCP element the hero, and be a still image under reduced motion and automation. Total added weight per route under 300 KB compressed until Lighthouse proves headroom.
- **Status:** `deferred` until GPT-6's session; no asset exists yet.
- **Evidence:** None yet. Acceptance is the four-viewport checkpoint on `home` and `blog-index`, light and dark, reduced motion, plus a Lighthouse re-measure against the 2026-09-05 baseline in `docs/site-experience-roadmap.md`.
- **Sirui decision:** 2026-09-05: "I will use GPT-6 later to make the experience better because it can generate images." Fable left the image-led parts open on purpose.
- **Revisit trigger:** GPT-6's first pass; any Lighthouse LCP or CLS regression on the homepage; Sirui's review of the first generated asset.

### Cross-document continuity for same-origin navigation

- **Hypothesis:** A short root crossfade between pages, with the navbar and progress bar held still, lets a reader keep their place in the site's chrome while the content changes, replacing a white flash with continuity.
- **Route:** Every same-origin navigation between two opted-in documents; the AI profile, the homepage, and the hidden page are not opted in, so navigations to or from them stay hard cuts.
- **Reference:** The CSS View Transitions Level 2 cross-document API; the site's own explain-the-page motion rules.
- **Licensing:** Platform feature; no external code.
- **Visitor benefit:** Object constancy for the chrome and a calmer page change, at the standard 180 ms duration, once per navigation.
- **Budget:** Pure opacity on the root snapshot, no element morphs, no clipping; browsers without support or with reduced motion get an instant swap; captures in the visual harness are unaffected because they navigate with `page.goto` and disable animations.
- **Status:** `prototype`; awaiting Sirui's judgment on a live click-through in all four theme modes.
- **Evidence:** Stylesheet emitted per document from `_includes/head.liquid`; timing in `_sass/_transitions.scss`; PurgeCSS safelists the pseudo-elements.
- **Sirui decision:** Not yet judged. Card-to-hero element morphs were set aside at first; on 2026-09-05 Sirui asked for the cinematic tier, so the cinematic layer now names the clicked card image and the case page's hero image `project-hero` for a shared-element morph in both directions (see the cinematic layer entry). The projects index's own FLIP is untouched.
- **Revisit trigger:** Sirui's live review, or any report of a flash, a doubled navbar, or a stuck transition.

### Hatched fill for later code-activity sources under high contrast

- **Hypothesis:** Readers who ask for `prefers-contrast: more` could tell the intern band from the personal band by texture as well as hue, so the stacked commit bands would survive grayscale printing and forced-colors modes.
- **Route:** The Build Rhythm commits panel on `/github-activity/`, only when more than one code-activity source is visible.
- **Reference:** The dataviz method's texture rule for the CVD/print/forced-colors case; the site's own seam-and-hue treatment shipped in the key redesign.
- **Licensing:** Site-owned SVG `<pattern>`; no external asset.
- **Visitor benefit:** Identity of the second source no longer depends on color alone in the one mode where color is deliberately reduced.
- **Budget:** No new value line; the key swatch must keep matching the band fill exactly, which a `url(#pattern)` paint breaks unless the swatch adopts the same pattern; no change outside the contrast media query.
- **Status:** `deferred`; the shipped high-contrast treatment raises the alt band to 0.7 opacity and widens the seam to 2px instead.
- **Evidence:** Olive versus the terracotta Claude area measures OKLab ΔE 15.5–17.0 across the four theme modes, so hue alone now clears the normal-vision floor; no high-contrast user evidence yet.
- **Sirui decision:** Not yet judged; the seam-and-hue pass was chosen because it keeps swatch equals fill.
- **Revisit trigger:** A forced-colors or grayscale-print review of the chart, or a third code-activity source.

### Dot Orbit behind Research Focus

- **Hypothesis:** A clearly perceptible but secondary moving field can make the three research modes feel more alive while the semantic 2D drawing remains the explanation.
- **Route:** Only routes that render the Research Focus component: the homepage and Website Revamp story.
- **Reference:** [Paper Shaders](https://shaders.paper.design/) by [Paper](https://paper.design/), plus the founder's [design walkthrough](https://youtu.be/P06RgnUKX_I?si=7xfPgwCjDHvjVG46).
- **Licensing:** Vendored minimal ESM closure from `@paper-design/shaders@0.0.80` under Apache-2.0, with license, notice, source, version, integrity, and per-file hashes retained.
- **Visitor benefit:** Mode changes gain a subtle sense of gathering, testing, and situating without adding another explanation or hiding the existing controls.
- **Budget:** One WebGL2 context; at most 480,000 processed pixels; offscreen and hidden-tab pause; deterministic reduced-motion still; complete 2D fallback; no layout shift or blocking loader.
- **Status:** `revised`; awaiting Sirui's live visual judgment.
- **Evidence:** Automated checks observed one live context, no more than 480,000 processed pixels, no layout shift, offscreen and hidden-tab pausing, mode-responsive parameters, a deterministic reduced-motion still, and an intact 2D experience after module failure and simulated context loss. Sirui's first live review found the original nested opacity treatment perceptually absent: the implementation existed, but the design did not communicate that it existed.
- **Sirui decision:** Strengthen the Paper color and compositing levels enough to be unmistakable on entry, while keeping the semantic canvas above it. Do not call an imperceptible effect “restrained.”
- **Revisit trigger:** Sirui's next live preview judgment, or any contrast, frame-time, context-count, layout-shift, or comprehension regression.

### Static Paper Texture for Website Revamp

- **Hypothesis:** A seeded paper texture can give the Website Revamp story a tactile, authored surface without spending another runtime WebGL context or delaying its text.
- **Route:** Website Revamp story only.
- **Reference:** [Paper Shaders](https://shaders.paper.design/) by [Paper](https://paper.design/), plus the founder's [design walkthrough](https://youtu.be/P06RgnUKX_I?si=7xfPgwCjDHvjVG46).
- **Licensing:** Site-owned deterministic output; the reproducible recipe records its Paper Texture inspiration, seed, parameters, output hash, and source credits. No third-party runtime code is needed for the image.
- **Visitor benefit:** The story gains a quiet material identity that supports its editorial pacing instead of adding another box or animation.
- **Budget:** One responsive WebP, no runtime context, no loader, decorative semantics, and sufficient foreground contrast in light and dark themes.
- **Status:** `kept` after the sitewide realignment release QA.
- **Evidence:** The deterministic WebP and recipe reproduce the same hashed asset. Four-viewport light/dark inspection showed no text obstruction, layout shift, or extra loading state.
- **Sirui decision:** Keep it as a story-specific material accent, not a new sitewide background language.
- **Revisit trigger:** The texture becomes visually generic, weakens contrast, or begins spreading to routes without a narrative reason.

### Static Paper fields for project identity

- **Hypothesis:** A small family of semantically matched shader fields can make projects feel authored and distinct without turning the whole site into one ambient effect.
- **Route:** Paper Waves on Build Rhythm and the playful-build category; Paper Static Mesh Gradient on DesignWeaver and the research category.
- **Reference:** [Paper Shaders](https://shaders.paper.design/) by [Paper](https://paper.design/), using the package's static Waves and Static Mesh Gradient shaders.
- **Licensing:** Deterministic WebPs generated from the vendored Apache-2.0 `@paper-design/shaders@0.0.80` closure; recipes retain shader names, parameters, output hashes, package version, and source URLs.
- **Visitor benefit:** Build Rhythm gains a cadence-shaped field, while DesignWeaver's many-dimensional design space gains a blended color field. The project index quietly previews that distinction at category boundaries.
- **Budget:** Two static WebPs totaling under 400 KB; no additional live WebGL context, loader, layout shift, or continuous animation; short owner-hover background shift only; hidden under increased contrast and forced colors.
- **Status:** `prototype`; awaiting rendered judgment on the project index and both project stories. The DesignWeaver field is masked to an ellipse behind the title and figure (2026-09-05): the scroll scene had stretched the full-box field into a two-viewport column whose edge read as a sharp color step against the page in evening mode.
- **Evidence:** Both outputs pass deterministic recipe/hash checks and direct pixel inspection. Route-level light, dark, mobile, and reduced-motion judgment remains before release. After the mask, pixel sampling at the DesignWeaver hero's sides shows no step in either theme where evening mode had a 12-level one.
- **Sirui decision:** Use different shaders only where their visual behavior helps explain the project. Do not assign every route a shader or turn shader variety into the site's navigation system.
- **Revisit trigger:** The fields read as generic decoration, compete with project evidence, cost too much on mobile, or fail to remain recognizably different at their rendered opacity.

### Paper Water for the 3D ocean

- **Hypothesis:** A restrained water shader could make the cliff-cave exterior feel more spatial and alive without becoming the subject of the homepage.
- **Route:** Homepage 3D desk exterior only.
- **Reference:** [Paper Shaders](https://shaders.paper.design/) by [Paper](https://paper.design/).
- **Licensing:** Reassess the exact package/version and preserve its license before any implementation.
- **Visitor benefit:** Stronger continuity between the room, cliff edge, and ocean when exploring the 3D view.
- **Budget:** Separate desk-scene lane; one-scene topology and reflection proof; stable low-end frame rate; reduced-motion still; no change to 2D/3D state continuity.
- **Status:** `deferred`.
- **Evidence:** None yet; do not infer feasibility from the Research Focus substrate.
- **Sirui decision:** Worth revisiting, not part of the sitewide realignment release.
- **Revisit trigger:** A dedicated desk-scene brief with full topology, performance, and cross-device acceptance evidence.

### Owned-photo editorial abstraction

- **Hypothesis:** A sparse abstraction of an owned travel photo could add personal visual memory to one story without introducing a generic stock-image mood.
- **Route:** One future photo-led post or project, selected before prototyping.
- **Reference:** [`Evianis/travel-photo-abstraction`](https://github.com/Evianis/travel-photo-abstraction).
- **Licensing:** Source-available with modification and redistribution constraints; do not vendor, modify, or redistribute the skill without a separate permission review. Use only an owned input photo.
- **Visitor benefit:** A story-specific visual pause that carries place and memory while keeping text readable.
- **Budget:** One static asset, descriptive alt text, no runtime dependency, and a before/after review showing that the abstraction supports rather than replaces the story.
- **Status:** `deferred`.
- **Evidence:** Reference reviewed; no site asset created.
- **Sirui decision:** Keep as a future owned-photo experiment.
- **Revisit trigger:** Sirui chooses an owned photograph and a story where place is part of the claim.

### One conclusion per chart

- **Hypothesis:** Giving each chart one explicit question and a reading speed matched to its evidence will make Build Rhythm and future data stories easier to enter.
- **Route:** Build Rhythm first; later chart-bearing stories only after comparison.
- **Reference:** [`lieflat-charts`](https://github.com/larashero3-dotcom/lieflat-charts/blob/main/README.en.md), used as an influence for conclusion-led charts and varied reading speeds.
- **Licensing:** Do not copy templates or code without a separate license decision.
- **Visitor benefit:** Faster orientation while exact values and boundaries remain available.
- **Budget:** No loss of metrics, table access, provenance, keyboard inspection, or uncertainty language.
- **Status:** `kept` in Build Rhythm; a reusable visual grammar remains `deferred`.
- **Evidence:** Four-viewport rendered review and legacy interaction checks confirmed that each chart opens with one question, the conclusion and limits precede implementation history, literal and linear readings remain distinct, and exact tables remain reachable without changing any metric or evidence boundary.
- **Sirui decision:** Keep the narrative principle. Do not adopt an external chart template until another data story proves the grammar transfers cleanly.
- **Revisit trigger:** The Build Rhythm release is deployed and reviewed at all four standard viewports.

### Retell the remaining project stories in situated waves

- **Hypothesis:** Giving each project the medium and pacing its evidence deserves will feel more human than applying one case-study template everywhere.
- **Route:** The project index and every project story not deeply rewritten in the current release.
- **Reference:** The “Less, but more Sirui” spine, the Website Revamp and Build Rhythm retellings, and the one-conclusion-per-chart lesson above.
- **Licensing:** Use project-owned text and assets; make a separate license decision before importing any external template, code, photograph, or generated visual system.
- **Visitor benefit:** Each project becomes easier to enter and more memorable without losing evidence boundaries or Sirui's phrases.
- **Budget:** Preserve every factual claim, source link, privacy boundary, reproduction record, accessible fallback, and project interaction contract. Deep-rewrite one route at a time with fixed before/after captures.
- **Status:** `deferred`; this release applies only the shared hierarchy, lighter type, provenance disclosure, and interaction-linked origin glint.
- **Evidence:** The two flagship retellings establish the first comparison pair. No claim is made yet that the same narrative shape fits the other projects.
- **Sirui decision:** Sequence future passes instead of forcing a uniform rewrite into this release.
- **Revisit trigger:** Start a new visual lane with the owning story sources and baseline captures available.

Suggested sequence:

1. **Spatial and data stories:** The Desk That Learned Depth, Paper Constellation, and Scholar Lens. Decide separately whether each story is best taught through interaction, diagram, or annotated evidence.
2. **Playful provenance stories:** Wall of Rejection, The IKEA Card Experiment, HCI Spooder-Man, Dogtor's Hidden Portal, and OpenAI Build Week. Keep the joke or surprise, then move custody details behind it.
3. **Research artifacts:** DesignWeaver, What Happened and Why, HotSpot, Physion, GraphHSCN, and Context-Aware Encoding. Lead with the research question and connect to canonical publication evidence where it exists.
4. **Standalone world:** Not A Good Driver. Retell only when surviving visual evidence can support more than the current role-and-sightline account.

## Reproducible rendering research (November 2026)

Sirui asked for a research loop that later models can continue with more time and tokens. The queue is [artwork/coastal-home/research/queue.json](../artwork/coastal-home/research/queue.json); the runner is [bin/coastal_research.py](../bin/coastal_research.py). Read the retained [representation review](graphics-representation-review-2026-10.md), [physics notes](../assets/js/home-scene/PHYSICS.md), [performance notes](performance-notes.md) and each owning review before proposing a replacement.

### Evidence and admission

Metadata discovery, abstract review, complete-method review, a code candidate and renderer qualification are separate states. A title, course abstract, successful compilation or a model's handback never advances the queue automatically. The initial leads are the [2026 Advances course](https://advances.realtimerendering.com/s2026/index.html), [dispersive shallow-water waves](https://research.nvidia.com/labs/prl/shallow-water-simulation/) and the [Neural Visibility Cache entry](https://jcgt.org/published/0014/02/01/). Their scene fit remains proposed. Do not describe the site as state of the art based on those leads.

`review` accepts a proposed lead but leases only its single research note. It preserves the input review labels, queue and implementation files. Record full-method section pointers, assumptions, license, retrieval/hash evidence, scene fit, rejected alternatives, limitations and one next experiment. `run` requires a reviewed ready entry with executable gates and exact file ownership. Neither mode commits, pushes, signs a cache, changes main or admits its result. The coordinator must inspect the actual patch and independently run the relevant gates; reported gate results alone are not qualification.

### Run and continue

Use the installed, locally authenticated Codex CLI. No API key is read, printed or added to Git. `doctor`, `next`, `context` and `dry-run` spend no model tokens. `discover` fetches only the exact queued primary URLs, retaining metadata and body hashes. It refreshes known leads; it is not an exhaustive literature search or new-paper discovery.

```powershell
python bin/coastal_research.py doctor --codex C:/path/to/codex.exe
python bin/coastal_research.py discover
python bin/coastal_research.py dry-run --id rain-ocean-impact --review-only --codex C:/path/to/codex.exe
python bin/coastal_research.py review --id rain-ocean-impact --max-seconds 300 --max-iterations 1 --codex C:/path/to/codex.exe
# After reviewing the note and recording a ready entry:
python bin/coastal_research.py run --id rain-ocean-impact --max-seconds 900 --max-iterations 2 --codex C:/path/to/codex.exe
```

An explicit `--model` selects a model later; omitting it preserves the local CLI choice. The wall deadline is 1?3600 seconds and iteration count is 1?3. Only an explicit structured `continue` triggers the next bounded iteration. These limits are not hard token caps. Keep usage exactly as emitted by the CLI, including failed turns; do not infer missing token totals or model identity.

Default raw state is outside Git under LocalAppData/coastal-research; each job retains its isolated named worktree, pinned baseline blobs, schema, prompts, JSONL, errors, patch, structured handback and hashed inventory. Keep concise decisions and observations rather than hidden chain of thought. A common-repository lock prevents concurrent runner jobs across worktrees. Do not move main or gh-pages, fetch, publish or refresh metrics during a model job. A guard failure creates an operator-review marker; inspect the retained failure before removing it. The Windows Job is assigned before the model command starts, so its child processes inherit containment. This is bounded nonadversarial orchestration, not a security boundary against malicious code.

The [actual protocol completion](../artwork/coastal-home/reviews/research-protocol-2026-11-01/README.md) verifies local authentication, the emitted schema, exact paths, bound evidence and process/ref guards using a real bounded model. Its earlier timeout and invalid semantic handback remain failed. The [rain fit note](../artwork/coastal-home/research/notes/rain-ocean-impact.md) now points to the published first-contact and bounded ocean-normal implementation; it does not claim a shallow-water reproduction, pool rain response or whole-scene speedup. The [November research plan](coastal-rendering-research-2026-11.md) is the current scientific cursor: actual temporal-change census, dependency-aware static surface reuse, and a separate compact learned-material lead. New code remains proposed until its exact method, lease and executable gates are reviewed.

### Automation and quality gates

`bin/install_coastal_research_task.ps1` registers a limited-user hidden daily task for **discovery only**. It starts no model jobs. The wrapper, raw receipts and task logs stay outside Git. Model research is an explicit bounded invocation using the commands above, with more iterations/time or an explicit later model when desired.

For every rendering experiment, preserve the complete house, clock, pose, shader inputs, actual viewport/drawing buffer/MSAA/backend and model/cache bindings. Retain failed controls and test rain-to-surface contact, shore/pool boundaries, lighting across angles and later room visits. A performance claim needs a quiet matched native GPU pair; Linux/Mesa proves function and a physical iPhone proves its own cost. Re-bake through the official producer when inputs change. No ray tracing, neural cache, FFT or WebGPU rewrite is accepted merely because it is newer.

The [November startup inspection](../artwork/coastal-home/reviews/startup-inspection-2026-11-01/README.md) rejects two low-value CPU hypotheses: repeated readiness lookups total about 1.5 ms and the measured shadow warmup has no identical duplicate caster submissions. Its concurrent ready times are diagnostic, not a speed comparison. The next startup hypothesis is the driver's critical asynchronous compile path under a same-avatar quiet pair; do not repeat the already-rejected mirror-skip shortcut.

## Completed Experiments

Move an entry here only after recording evidence and Sirui's decision. Keep removed experiments too: knowing why an idea failed is part of the site's professional vision.

### Interaction-linked glint for origin stories

- **Hypothesis:** A tiny glint can stay out of the reading hierarchy, then become legible when someone engages the artifact or focuses the provenance route.
- **Route:** The 2D/3D switch, Wall of Rejection, Scholar Lens, Paper Constellation, Build Rhythm and the projects index; the hidden blog portal's reveal-on-discovery origin.
- **Reference:** The site's existing source-linked project stories and Sirui's request for subtler motion and illumination.
- **Licensing:** Site-owned SVG and CSS; no external asset.
- **Visitor benefit:** Intended: curious readers follow the design story without icon clutter. Observed (2026-10-12 live review at 1440/390, four themes): at rest the 2–3 px mark read as a stray rendering speck beside six widgets, so it neither stayed quiet nor signalled a route.
- **Budget:** 44px target; immediate focus ring; no spatial animation, tooltip, pulse, or JavaScript.
- **Status:** `removed` (2026-10-12). The include and its styles remain only for the hidden blog portal, which reveals its origin after discovery; the projects index keeps its visibly labelled route as a plain text link.
- **Evidence:** Four iterations: a dot-and-line mark (read as a slider), a hover disclosure (confusing), a `story ↗` wordmark (too prominent when repeated), then the at-rest glint (read as an artifact in the 2026-10-12 review screenshots).
- **Sirui decision:** Retire the glint (2026-10-12); origin stories stay reachable from the projects index and each case page. This follows his rule "when a review calls an element confusing, remove it rather than tune it".
- **Revisit trigger:** A route-finding problem that a visible, labelled link would solve better than the projects index.

### Homepage build ledger and desk-scene tally

- **Hypothesis:** Publishing what the site cost in machine work (Codex tokens, agent-hours, commits, estimated kWh, and a tongue-in-cheek API-rate replay) as an honest receipt beside the contact links would make the vibe-coding story concrete and give the homepage one candid, slightly funny number block.
- **Route:** The homepage Connect section (`.home-agentic-tally` with four stat cells and the Sam-money cost tooltip), the 3D desk's compact `commits · tokens` tag, and the Build Rhythm token-rhythm and personal-agent panels on `/github-activity/`.
- **Reference:** The "honest receipt" idea in Less, But More Sirui; retained Codex session logs on one Windows checkout; this repository's Git history.
- **Licensing:** Site-owned markup, SCSS, Python, and one owned image (`sam-money-altman.png`), all removed with the feature.
- **Visitor benefit:** Intended: a scale marker for how much agent work the site took. Observed: once every agent user has billions of tokens the numbers stopped differentiating anything, and the caveats needed to keep them truthful outgrew the joke.
- **Budget:** Exceeded. The write audit took 50 to 110 minutes on the personal laptop and the hook's daily check about 100 seconds; 236 ledger-refresh commits (of roughly 1,980 on `main` by 2026-09-08) inflated the very commit count the block displayed.
- **Status:** `removed` (2026-09-08).
- **Evidence:** The audit read one machine's Codex logs only, so the published 13B tokens, 831 agent-hours, and 520 commits undercounted Claude and every other account while the refresh commits overcounted the build. Removal covered `_layouts/home.liquid`, `_includes/home/hero.liquid`, `_sass/_home.scss`, `assets/js/home.js`, the Build Rhythm page, script, and styles, the ledger tooling and data, the doc and skill, the hook branch, CI path filters, and the Playwright cases.
- **Sirui decision:** Remove, not tune: the numbers no longer say anything a reader could not assume, the accounting cost more than the joke returned, and the refresh commits polluted the history. One plain sentence linking the Website Revamp story and Build Rhythm replaces the block, and Build Rhythm keeps its code-history explorer only.
- **Revisit trigger:** A cross-account, cross-agent usage source that is exact, privacy-safe, refreshable in seconds, and a story in which the number itself changes what a reader understands.
