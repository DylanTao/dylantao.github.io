# Website Design Heuristics

Use this file as the shared design memory for the homepage and the portfolio. The goal is a personal academic site that feels thoughtful, alive, and readable without becoming a corporate product site or a visual demo reel.

The design spine is **Less, but more Sirui**: lively, fun, unmistakably personal, and intentionally designed, with fewer things competing for a visitor's limited attention.

Agent-facing Codex overlays live in `.codex/skills/website-design-critique/SKILL.md`, `.codex/skills/portfolio-writing-voice/SKILL.md`, and `.codex/skills/tacit-knowledge-to-skill/SKILL.md`. This file stays the canonical human-readable source; skills point here by heading instead of copying it. Desk-scene specifics live in `docs/homepage-desk-scene-brief.md`, unproven ideas in [`docs/design-experiment-backlog.md`](docs/design-experiment-backlog.md), and the Material-Lite token grammar in `docs/material-lite-revamp.md`.

## Decision Order

When two heuristics compete, protect the earlier concern first:

1. Research meaning, factual integrity, source credit, accessibility, and a working route.
2. First-glance comprehension: who Sirui is, what the work asks, why it matters, and where to go next.
3. Proof proximity, reading order, responsive layout, and legibility.
4. Discoverable interaction state, bounded motion, and clear recovery paths.
5. Materiality, atmosphere, personality, and delight.

A more expressive result is not better if it weakens an earlier concern. Treat `must` and `never` rules as contracts; treat named visual references as taste guidance that still needs rendered evidence. Apply this order to every substantive choice, not only motion: what should the visitor understand, notice, feel, or do, and why is this treatment better than the simpler alternative?

## Less, But More Sirui

- Spend attention deliberately. Prefer fewer containers, hierarchy levels, competing actions, and repeated explanations; give what remains enough space and specificity to matter.
- Use a card only when it communicates interaction, containment, or a meaningful boundary. A summary that repeats the next section becomes whitespace, a hairline, or a plain list.
- Lively does not mean constantly moving. Let one idea, gesture, or visual surprise carry a section, then let the rest of the page breathe.
- Keep the site fun and Sirui. A warm aside, honest receipt, unusual interaction, or small joke is welcome when it reveals the person, the research process, or the evidence behind the work.
- Content earns its place. Explain the idea once in clear language, keep proof close to it, and move custody or reproduction detail into an optional disclosure when it would interrupt the human story.
- A change has to add meaning, not another thing to look at. When a review calls an element confusing, remove it rather than tune it (Sirui, 2026-09-05).

### An Evolving Spine

The spine is stable enough to guide decisions and open enough to learn. Experiments are welcome when they strengthen meaning, personality, or discovery and survive rendered critique across the required viewports, themes, input modes, and accessibility states. Record uncertain ideas in [`docs/design-experiment-backlog.md`](docs/design-experiment-backlog.md) with a hypothesis and a revisit trigger instead of freezing the design language or shipping an effect without evidence.

### Identity Through The Whole Composition

Explain the existing choices before generating alternatives. Inter supports a readable shared hierarchy; orange is a recognizable identity cue, while time-of-day accents communicate action and state; the coastal studio brings personal place, warmth, and curiosity. These are complementary roles, not a prescription to put every motif on every page. Keep the [Material-Lite grammar](docs/material-lite-revamp.md#2026-10-design-language-refresh) and scene contract rather than inventing another brand system.

- Ask what the composition implies about Sirui before reading its labels. Do the voice, imagery, spacing, annotations, and control behavior suggest the same thoughtful person and intellectual direction, or several unrelated templates?
- Repeat meaning, not decoration. A motif needs a recognizable role; annotations should consistently connect an observation to the decision it informs. Reuse existing label, focus, selection, and disclosure behavior; do not stamp numbered markers onto every figure.
- Keep a short rationale beside a proposed variation: intended meaning, existing choices retained, one change, and what would show it works. A familiar typeface is not an AI-provenance test; do not swap Inter merely to appear distinctive.
- Let real art, places, objects, and reader frustrations sharpen judgment. Translate their useful relationships into this site's language rather than borrowing a visual costume.

### Signature Copy Locklist

These phrases carry Sirui's voice or research framing. Preserve them exactly unless Sirui explicitly approves a rewrite; do not condense them merely to reduce word count:

- “Making AI tools that sharpen design judgment.”
- “Scaffolding taste in an age of generative abundance.”
- “Design, Evaluate, Situate.”
- “Vibes -> Variables -> Value”
- “Make better design decisions visible.”

<a id="three-narrative-type-roles"></a>

### Five Type Roles

Sirui's September 14 refinement replaces the mixed serif/sans system with Inter throughout headings, prose, navigation, and metadata. Keep the research language intact; use spacing and a small hierarchy to organize it.

- **Page title:** 34–44 px, weight 600.
- **Section title:** 26–28 px, weight 600.
- **Subsection:** 20–22 px, weight 600.
- **Body:** 16–17 px, weight 400, comfortable line spacing.
- **Metadata and controls:** 14 px, weight 400 or 500.

Inter regular and italic are self-hosted with the SIL OFL in `assets/fonts/inter/`. Use weights 400/500/600. Reserve monospace for actual code. Opened project and blog pages share an approximately 68-character column: title, prose, resources, and end navigation align. Wide figures extend symmetrically. Count characters of running text, not `ch` units: `ch` is the width of "0" and resolves against each element's own font, so the old 68ch token measured 91–95 characters of Inter and grew wider on headings (corrected October 12 with a 33.5rem column). Desktop contents navigation sits outside the column; smaller screens use one disclosure. Preserve index grids and expanding previews.

### Human And AI Are Different Reading Surfaces

- **Human routes** are visual, warm, selective, and first-person. They make a question easy to feel, show the most useful proof, and reward curiosity without asking the reader to decode a development log.
- **AI routes** are compact, semantic, source-linked, motion-free, and information-dense. They expose stable anchors, plain fields, evidence boundaries, and reproduction paths without inheriting decorative human layouts.
- Reciprocal Human/AI links preserve the closest meaningful context. Shared canonical facts may project into both surfaces; the presentation is never forced into one compromise template.

### Story With The Right Medium

Tell each design story through the best combination of text, image, interaction, and truthful data. Do not force every case study into the same card grid. Some claims need a sentence, some a before/after image, some a chart and exact table, and some an interaction the visitor can try. Mixed media is coherent when every element advances the same question.

## Agent Quick Index

| Task                                 | Start with these headings                                                                                                                                                                           | Agent overlay                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Sitewide or homepage critique        | Decision Order; First-Glance Story; Visual Hierarchy; Accessibility And Quality Checks; Screenshot Critique Ritual; Proportional Visual QA; Responsive Layout; Lessons From Ten Agent Design Skills | `$website-design-critique`                                      |
| Blog, project, or case-study writing | Decision Order; Content; Page Archetypes; Blog Voice; Conservative Inspiration Boundaries; Process Artifacts                                                                                        | `$portfolio-writing-voice`                                      |
| Homepage 2D/3D desk scene            | Decision Order; Motion; Objects And Materiality; Responsive Layout                                                                                                                                  | `$homepage-desk-scene` plus `docs/homepage-desk-scene-brief.md` |
| Recording a durable lesson           | Decision Order; the affected topic heading; Reflective Practice; Maintenance And CI                                                                                                                 | `$tacit-knowledge-to-skill`                                     |
| Evaluating a design experiment       | Less, But More Sirui; Motion; Acceptance Evidence; `docs/design-experiment-backlog.md`                                                                                                              | `$website-design-critique`                                      |

Begin with the rendered route and the visitor problem, not with a preferred effect. Keep one-off implementation notes in the owning file; add to this document only when a lesson generalizes beyond the current patch.

## First-Glance Story

- A rushed visitor should learn, within 15-30 seconds: who Sirui is, his intellectual direction, what design judgment and taste mean in that work, and where to explore next. Do not require paper or project recall as the only sign of a successful first impression.
- Current direction (2026-10-24): strengthen personal voice, thoughtful design, and a coherent evolving Sirui identity, not a paper/project-showcase-first homepage. Keep papers and projects accessible; do not move them forward merely to satisfy an earlier-evidence formula.
- Lead with the research motivation, then Scaffolding for Taste → the full Research Focus → selected publications → compact updates. Keep that three-section research sequence intact; project links remain available in the opening actions.
- Every section answers one visitor question:
  - Start: Who is this?
  - Taste: What is the intellectual thread?
  - Focus: What are Sirui's research loops and areas?
  - Publications: What concrete evidence should I open first?
  - Updates: What is active right now?
  - Students: How can someone work with Sirui?
  - Connect: How can someone follow up?

## Visual Hierarchy

- One dominant headline per viewport.
- Section labels help scanning; keep them quiet and consistent. Category headings on index pages are real headings set in the heading role, so a reader sees the groups before the labels inside them.
- Prefer fewer, stronger calls to action over many equal buttons.
- Put proof close to the claims that need it: projects, publications, venue labels, and updates sit near the research story they support. This is a local evidence relationship, not a rule to foreground papers before the intellectual direction.
- Rank attention by meaning: what should be noticed first, second, and only on request? Check whether size, contrast, motion, and placement actually produce that order. An important explanation must not whisper beside a glowing but secondary action.
- Every ounce of ink should matter: black text, colored text, borders, cards, shadows, and lines alike. Whitespace clarifies grouping; it does not create empty drama.
- Repeat information only when it improves orientation. Pinned content is a route into the work, not a reason to remove that work from the chronological archive.
- When comparable time series begin on different dates, keep every verified earlier segment and let later series join when their evidence begins; never truncate shared history to force a common start.
- Line breaks are part of hierarchy. If a phrase leaves one orphan word on a line, adjust width, type size, or copy before accepting the wrap.
- Research figures stay inspectable: `object-fit: contain`, no decorative crops, intrinsic width and height declared so the layout never jumps, and an aspect hint in front matter for an unusually wide or tall teaser. Sirui's September 14 refinement permitted reviewed outer-background masks, with a light halo on dark themes. On November 17 he found them not well done (jagged light fringes around the labels on the dark theme) and asked for the old design reproduced as Figma-like vectors that take any colour theme. So a schematic teaser (an interface overview, a pipeline, a concept diagram) is redrawn as SVG in `_includes/figures/`, at the original figure's coordinates (scroll lenses given in percent still line up), with every colour a custom property and a dark set under `html[data-theme="dark"]`; a standalone copy with its own paper serves `<img>` uses such as cards; the original PNG stays for social cards and the "Open original figure" link. Data plots, measurements, galleries of results and photographs are never regenerated: they stay the original image on its own paper.

## Color

- Brand orange (`#f07a38`) is identity: the fruit and rare warm details that carry meaning. Links, controls, focus, and selected states use the active time-of-day accent. Never spread orange through page washes, generic cards, or every interactive state.
- Mint and sky are semantic highlights for contrast or one specific idea. Neutral surfaces carry most of the layout.
- If color does not communicate hierarchy, state, or meaning, remove it. Colored ink means action, active state, status, or a deliberate grouping; a tinted card is not a cure for a section that feels empty.
- Avoid a page that reads as all orange, all pastel, all purple, or all gradient.
- The time-of-day themes change atmosphere, not the research story: morning dawn rose, noon Pacific blue, afternoon sea glass, evening moonlit lavender. Each palette needs hue variety and contrast, registers through the whole surface hierarchy (page field, cards, elevated surfaces, outlines, shadows, footer), and keeps backgrounds clean rather than muddy. Verify representative routes in every mode before calling a palette sitewide.
- Tone separates content, not shadow or glass (2026-10-19, after Apple's Liquid Glass and Material 3 Expressive both reserved translucency for floating controls): a resting card is one tonal step off the page, an open card's story sits on white stock, and the current page, format, deck level or segment shows as one tonal indicator. Shadows belong to things that float, including a card for the moment a pointer lifts it.
- Keep accessible accent ink separate from lighter pastel fills. Links and labels need a darker contrast-safe mode color; selected controls may use the related pastel only with its own tested on-fill text color.
- Themes default from the visitor's local time. A manual choice is remembered for the session, then the time rule returns; a page left open across a time boundary changes automatically only when the visitor has not picked a theme in that session.
- Evening mode uses moonlit lavender for actions and restrained containers over neutral blue-black surfaces. The fruit stays orange because it is identity, not a dark-mode action color.

## Motion

- Motion never gates visibility. A card or deck carries its words as one surface; story text does not wait for a second rise-in after the layout has changed. Reduced motion and an interrupted transition expose the complete current state.
- Motion explains the page; it does not decorate it. Good motion: section reveals, active rail state, hover feedback that says "this is clickable", and, on pages that opt into the cinematic layer, scroll-driven scenes that walk a reader through one figure.
- Bounded cinematic motion (Sirui, 2026-09-05): a sticky figure with a moving lens while three steps scroll past; the homepage Research Focus sketch pinned beside its three lens notes so the note in view picks the lens; staggered entrances for cards and reading blocks; a soft light that follows the pointer over card grids (never a tilt, 2026-10-19); count-ups on one or two proof numbers; a clicked project image that travels into the case page through a cross-document view transition; shallow parallax only between two layers that belong together (a principle note behind its thesis, a figure beside its copy), whole and uncropped, under a third of the block's height. Each plays once per element or slower than reading, never takes over scrolling, and every one is a still page under reduced motion, without a fine pointer, or under automation.
- Pinned stages need their own well (Sirui, 2026-09-05, after the Research Focus sketch slid into the Exploring row and left its column half empty): a sticky grid item can travel to the end of the whole grid, so wrap the pinned element in a block that spans only the rows it belongs to; size it to the viewport under the navbar, never taller than a 3:4 portrait of its column and never shorter than the stacked layout's stage; and when a scene grows past one viewport, any pre-rendered field behind it must fade out before its box edge, or that edge shows as a sharp color step against the page.
- Rejected in review (Sirui, 2026-09-05): side threads that track scroll progress, gradient blobs behind page titles, and titles that drift against the page. They moved without meaning anything.
- Bad motion: constant fast movement, unrelated loops, cursor trails, scroll or wheel hijacking, clipping as the default way to make drama, and anything that competes with reading. Anchor smoothing and reveal timing keep native scroll control.
- Always respect `prefers-reduced-motion`: a still composition with all content, never a hidden idea.
- Review new motion at a tenth of its speed (`document.getAnimations()`, then `playbackRate = 0.1`) and look for content that pops before its container, clipping, and one-pixel jumps (after Jakub Krehel).
- One motion language (October 2026): the site's damped springs live once as CSS tokens (`_sass/_springs.scss`) and once for scripts (`assets/js/site-motion.mjs`), held in step by a test. Things that change place or size use `layout`, content arriving uses `gentle`, controls use `confident`, desk toys `playful`; the 3D home's loading sketch is the quality bar. An interrupted motion hands its speed to the next one instead of restarting, and an element gets its own transitions back once its entrance settles.
- Surfaces and decks (2026-10-19, `_sass/_glass.scss`, replacing the October 18 glass cards): content is flat and tonal, and only chrome that floats above it (navbar, theme menu, back-to-top, search palette, the deck trail) is translucent, never one glass over another. A hovered card lifts on the confident spring while a soft light pools under the pointer; it never tilts, and its picture never drifts. A pressed button squares its corners on the morph spring and springs back; touch gets the press only. Parent projects are decks that open in place: the opened card becomes the level's banner, its children fan out in a ripple, and the level above folds into a trail that walks back up. A level change measures layout once before and once after and writes nothing in between; focus waits for the next frame. A card's or level's one scroll is planned in the new layout and rides the change's own spring, so the page arrives as the motion settles, never after it.
- Autoplay is acceptable only when it is slow, pauses offscreen or in a hidden tab, and stays visually secondary to the words. Ambient motion echoes the main interaction, quieter than the text and strongest near the relevant section.
- If an animation competes with the explanation, change the layout before decorating the animation. Claim and controls come before the moving field.
- Choreograph attention around one understandable relationship at a time: establish context, show the relevant change, then let the reader inspect its consequence. Keep essential content available without waiting for timed tabs or replaying a sequence; the static/reduced-motion version must communicate the same relationship, not merely its final decorative frame. Native scrolling is an existing contract, not a new feature to add.

### Research Motion Rules

- The homepage motion section is a research diagram first: design means option exploration, evaluate means evidence and traces, situated means context-aware assistance. Each mode carries enough copy to make the metaphor readable before a visitor interprets the motion.
- Keep canvas geometry abstract enough to avoid fake data and structured enough that each mode has a reason to exist, with a stable number of lines and dots and lower density on mobile.
- A pointer may bend or separate the field inside the bounded canvas, easing in on entry and decaying on exit. Nothing snaps because a cursor crossed a boundary, and nearby page space is never an invisible accelerator.
- Local theme controls near the sketch mirror the global theme state exactly. No second, hidden source of truth.

### Research-Grounded Motion Intention

Before keeping an effect, record the visitor problem, trigger, semantic meaning, stop or recovery condition, reduced-motion equivalent, and acceptance evidence.

- Motion is justified when it preserves object identity, reveals a real change, clarifies an affordance, or encodes a truthful interaction or measured state. Kinetic intensity is information: particle count, velocity, direction, and trail strength change only with a named interaction or truthful state.
- Use one coordinated transition by default; stage only when separating meaningful changes makes their relationship easier to understand. Interactive motion settles into a valid state after interruption and keeps a readable still state, equivalent text, and keyboard path.
- Progressive or changing values expose freshness and provenance; never animate a static snapshot as if it were live activity.
- A data story teaches one visual relationship at a time, moves from a plain-language question through annotated examples, then hands control to the complete explorer and exact table. Scroll may choose an explanatory state but never hijacks the wheel, rewrites reported values, or becomes the only route to the evidence.
- Small editorial constellations use deterministic semantic axes and a few source-reviewed edges instead of force simulation; keep node size, citation influence, status, and future-work timing as separate channels; preserve the authoritative list by default; and become labeled thread trails on narrow screens rather than shrinking into illegibility.
- Research grounding: object constancy and simple staging from [Jeffrey Heer and George Robertson](https://idl.cs.washington.edu/files/2007-AnimatedTransitions-InfoVis.pdf); narrative checkpoints from [Edward Segel and Jeffrey Heer](https://idl.cs.washington.edu/files/2010-Narrative-InfoVis.pdf); interruptible intermediate/final animation-state management from [CMU DIG's Counterpoint](https://dig.cmu.edu/publications/2024-counterpoint.html); accessible alternatives and animation control from [Chartability](https://www.frank.computer/chartability/). These are principle-level influences; no source assets, layouts, or code are copied.

### Accepted Intent Record

The September 2026 direction is an editorial research notebook and an inhabited coastal home. Completed work lives on `main`; screenshots, tests, and measurements belong in its handoff. Historical acceptance notes and detailed experiments are preserved in [the pre-redesign record](docs/history/research-studio-2026-09/website-design-heuristics-before.md), rather than mixed into active design rules.

Current contracts:

- Keep the keyboard skip link, semantic main landmark, inert collapsed panels, source-linked figures, and contextual Human/AI navigation.
- After the homepage opening, move through Scaffolding for Taste → the full Research Focus → the existing selected publications → compact updates, then students and contact (Sirui, October 5 correction). Explain the thesis once and render the complete focus section once, with its modes, notes, Exploring items, and credits. Keep `#focus` on that full section. Center the thesis reading column; the Don Norman photograph stays in the talk note and design notebook, while the homepage keeps the broader source credit and talk link.
- Case-study links must be available on an unexpanded project card. Keep the optional preview, FLIP, hover light, and image morph as purposeful interactions.
- A blog opening precedes its contents. One contents rail on desktop becomes one native disclosure on mobile; never stack competing contents controls.
- Preserve the compact Wall of Rejection near the top of publications, its source credit, and its inspectable records.
- Numerical evidence keeps its exact value at every frame. Emphasize the number without counting through false results.
- The homepage scene uses San Diego time for an authored routine; surrounding themes stay visitor-local or manually selected. One exception: an hour chosen on the theme panel's sun arc previews that hour everywhere at once (theme, page sky glow, the 3D home, the footer coast), and Now returns each to its own clock. Details live in [the scene brief](docs/homepage-desk-scene-brief.md).
- Preserve the existing Build Rhythm source-calendar, commit/line-count, and missing-evidence contracts in the [historical technical record](docs/history/research-studio-2026-09/website-design-heuristics-before.md). This redesign does not change their data semantics.

Code history appears only after an exact source-calendar contract passes; otherwise show one compact `Code history is being rebuilt.` state. The current schema-6 contract carries total and authored commits only, with schema-5 reading retained during migration. Matching `YYYY-MM-DD` labels does not imply a shared timezone. In that contract, each source's `commits` is its reported total and `authored_commits` is the non-merge, non-deploy subset. Personal-source GitHub contribution parity has a specific scope: do not extend that claim to other sources or a combined total.

Sirui's September 27 refinement gives Build Rhythm and the GitHub profile one tall commit chart, larger total and authored counts, and more labeled logarithmic steps. Additions and deletions no longer appear in their charts, summaries, legends, or tables. Keep the versioned input contract compatible while presenting only the commit rhythm.

The September 29 refinement retires diff collection from the default refresh and uses square-root spacing on Readable, with granular ticks and exact counts. The website plots days; the profile groups the same personal record by week. Keep completed-day and refresh dates explicit. GitHub's contribution calendar includes other activities and some replaced-history credits, so it is a different measure from the current eligible-branch commit count.

The October 6 concept A refinement keeps cumulative recorded history visible above one fixed Daily/Weekly detail slot, inside one charcoal panel. From/To and All years sit beside the 48 px total; the selected range rebases both headline and line to recorded commits in that range. A separate detail-year control stays within the range. Small screens split the daily calendar into two half-year blocks. Controls and colors use 160 ms transitions; date-keyed geometry changes take 220 ms and retarget from the current painted positions. Exact values and labels update atomically, with no number counting, line entrance, text fade, or cascade. Reduced motion settles immediately. Preserve verified zero versus absent values, the exact last verified date, keyboard/touch inspection, the native daily-value table, and all source-calendar boundaries.

## Objects And Materiality

- Borrow Jackie Hu's portfolio as an interaction principle, not a visual costume: a personal site can feel like a small desk of artifacts when each object teaches something real about the person. Credit influences plainly; borrow principles, never assets, code, layout, or exact styling.
- Objects are proof. Playful objects point to actual tools, papers, teaching artifacts, or active research threads. If an object cannot answer "what proof or process does this point to?", remove it.
- Hover previews the current state and answers "what is this and why open it?"; explicit controls change state, sit where the state lives, and stay reachable by touch and keyboard. Playful metadata (titles, artists, durations, catalog notes) waits behind a deliberate reveal.
- A widget's origin story lives on the projects index and its own case page, not as a mark on the widget. Sirui retired the at-rest origin glint on 2026-10-12: after four revisions it still read as a stray speck. Where a visible label already names the story ("How this card view began"), use a plain text link; the hidden blog portal keeps its reveal-on-discovery origin. Never a competing label, continuous pulse, slider-like line, or popover.
- Small rotations, lifts, image zooms, and caption emphasis are enough. If a visitor remembers the motion more than the work, simplify it.
- Material effects are quiet evidence framing: white stock first, warm hairline edges, paper-thickness shadows, and restrained stains placed on or directly behind a specific artifact. Avoid fake crosshatch grain, visible fibers, decorative connector lines, colored fills, clip-art stains, and large rounded app-card shapes when the metaphor is paper. Use CSS texture first; add image assets only when the object is itself evidence.
- Keep one material language per stage and one slip per claim. A coffee ring is the band a mug's foot prints (coffee gathered at both edges, a clean circle inside), broken in places and quieter than the artifact titles in both themes. It rests on the top slip where the mug stood (Sirui, 2026-10-24; it lay beneath the slips from 2026-10-19), clear of their words, and settles in once without a wet-to-dry play. Judge it against a photograph of a real mug ring: a drop-shaped rim reads as a pale disc. Dark-mode materiality is native to the theme: muted theme-aware surfaces, not white paper forced into evening.
- Never fake copyrighted music. The album is a visual artifact with liner-note metadata and a source link; no unrelated free music, generated tones, progress bars, elapsed time, or volume UI. Future audio must be owned or licensed, explicitly activated, visibly controlled, and never triggered by keyboard focus.
- Interactive appearance is a promise. An input, drag handle, button, or playback cue must perform the implied action; otherwise present it as clearly static illustration. Can a first-time visitor predict what happens, find its current state, and recover after interruption?
- Annotations and speech bubbles point to a real idea and never cover a face, evidence, or a primary figure. Color in a bubble separates roles; neutral stays the default. Portrait hovers preload and crossfade.
- Extend the paper language only where it clarifies process: case-study process notes, teaching artifacts, and the website-revamp story. Publications, CV, and archives stay utilitarian, and a playful object in a blog post needs a reason inside the story. Reuse the homepage's paper system before inventing a new effect.
- The intellectual thesis and a clear next step stay more important than the desk atmosphere; that does not require a paper showcase above the fold.

## Navigation

- Keep the global nav simple. It tells the site story in order: about, publications, projects, blog, CV.
- Use in-page navigation only when it helps a reader understand the structure: a compact story rail on desktop, inline or collapsed on narrow pages, then a small on-demand control after the top of the page rather than a sticky card.
- Floating reading aids need exit conditions: hide near the footer, reappear on scroll-up or section change, and keep the trigger out of the text column. Active state matches the section being read.
- Anchor links land with enough top spacing below the fixed nav.
- Explain relevance before asking visitors to categorize themselves. Offer useful routes without a mandatory audience selector; check whether labels, examples, or prestige cues unintentionally suggest that only one kind of reader belongs.

## Content

- Keep Sirui's voice warm and specific. Write plainly: short sentences, concrete nouns, verbs that name what happened, and no mannered phrasing, throat-clearing, or rhetorical flourish (Sirui, 2026-09-05).
- Avoid generic AI/design language unless it is tied to a concrete research question or project. Words such as "system," "artifact," and "scaffold" need a named object beside them.
- Project and blog pages tell the concrete story first. Design philosophy lives in process notes or heuristics, not in place of what happened.
- A fun-project opening answers four questions without a case-study template: What is this? What did I make? What changed while I designed it? What should the result let someone notice, do, or feel?
- Story labels carry information. Replace empty stage names such as "Spark / Turn / Now" with the actual version, problem, decision, or current behavior they introduce.
- Lead with what a project does and why it matters. State privacy, provenance, or evidence limits once near the relevant claim; do not repeat defensive “X, not Y” constructions through the story.
- Polish preserves research meaning. A tighter phrase is worse if it narrows the claim, erases scope, or turns a thesis into a UI slogan.
- The AI in Design 2026 report frames AI as changing tools, craft, and teams. Borrow the questions, not the corporate tone. A compact influence note can credit Katie Dill and the report, including the line: "AI is sparking a creative renaissance in design."
- Keep the main page centered on Sirui's work, not on external inspiration.

### Judgment Behind The Deliverable

Sirui's November 1 reference is [Jakob Nielsen's portfolio critique](https://www.linkedin.com/posts/jakobnielsenphd_ux-designportfolio-careeradvice-share-7521466299072462848-Dt2u/): make the decisions behind a result inspectable. Apply that to research and teaching outcomes in this academic portfolio; do not invent commercial impact or repeat the post's study statistics without checking the study.

- Put a consequential choice beside the artifact it changed: the problem, alternatives actually considered, criterion, chosen direction, and tradeoff. Use the project's own evidence and credit the people who made the choice.
- Distinguish an observed result, a participant report, and an untested hypothesis. A polished screenshot demonstrates appearance; it does not establish learning, usability, adoption, or research impact.
- Let visitors compare the relevant alternatives or open the supporting evidence without reading a development log. Preserve an effective story instead of adding a repeated process template to every project.
- Review controls with [Nielsen's usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): visible state, recognizable destinations, clear exits, useful feedback, and recovery. Keep Sirui's atmosphere and playful details while making the next action understandable.

### Dual-Audience Publishing Intention

- Machine-first content is route-addressable, server-rendered, semantic, source-linked, and human-auditable. JavaScript may improve copying or state feedback; it never gates the research record.
- A dark terminal aesthetic is not AI readability. Keep the site's theme and normal reading typography for prose; reserve monospace for labels, paths, identifiers, and format cues.
- A why-cite guide keeps contribution, reported evidence, and scope together so a reader can judge fit without mistaking author interpretation for a paper result. Bibliographic facts live in the canonical bibliography and editorial interpretation in a separately validated overlay; human cards, machine pages, structured data, and raw citation files all project from that shared contract.
- `/llms.txt`, raw Markdown, and structured data are retrieval aids, not ranking promises. Crawlable HTML, stable paper URLs, searchable PDFs, canonical identifiers, and scholarly indexes remain the discovery foundation.
- The Human/AI switch is a route change: ordinary links with visible current state, entry at the closest stable section or paper anchor, return to the closest canonical counterpart (recomputed after direct hash edits and Back/Forward navigation), a usable mobile and no-JavaScript fallback, and no silent redirect from a stored preference. Without the coordinating script, immediate native anchor placement beats pagewide smooth travel.
- Keep the final machine-view section current through small post-load corrections with a bounded document-end tolerance; never synthesize a URL hash because the reader scrolled. Name links that intentionally exit to a human page, and use `rel=alternate` only for a genuine representation of the current document.
- Help web agents by reducing redundant observations and exposing descriptive semantic links, stable section IDs, canonical/raw alternatives, and source provenance. This adapts lessons from [Mind2Web 2 (NeurIPS 2025)](https://dblp.org/rec/conf/nips/GouHNGLQKYGSSWC25), [AgentOccam (ICLR 2025)](https://dblp.org/rec/conf/iclr/00030CFCKR25), [WebLINX (ICML 2024)](https://dblp.org/rec/conf/icml/LuKR24), and [VisualWebArena (ACL 2024)](https://aclanthology.org/2024.acl-long.50/) without claiming that an alternate view or `llms.txt` guarantees discovery.
- Design influence: the Human/Machine framing adapts [Paxel](https://paxel.ycombinator.com/) as demonstrated by YC Head of Design Eve Bouffard with Aaron Epstein in [Y Combinator's 2026 design walkthrough](https://youtu.be/VbqaL_eHhKY?t=433); the site adds static URLs, no-JavaScript readability, and explicit scholarly provenance.

## Accessibility And Quality Checks

- P is a deliberate playful companion, requested by Sirui on September 13. Give it delayed, damped movement and occasional independent actions; let gaze lead the head and the head lead travel. Its white material and shadow should respond to all four themes. Use clear margins and gaps, protect links and prose, keep remarks short and infrequent, and restore every nudged object without changing layout or content. Start an autonomous journey within 4–8 seconds, then use varied 12–24-second intervals. Retire the persistent nap preference; short rests end automatically. Keep a composed reduced-motion pose. Transfer one identity between page and room; keep the semantic AI routes undecorated. Detailed behavior belongs in the [scene brief](docs/homepage-desk-scene-brief.md#pip-the-studio-companion).

- Check light mode, dark mode, mobile, tablet, and desktop.
- Floating decoration must use the settled layout: refresh its clearance after fonts, images, or reading aids reflow, and protect SVG charts and metadata chips as well as prose.
- Check keyboard navigation, visible focus, and that collapsed panels are not hidden tab stops.
- Inspect the rendered heading outline and duplicate IDs after JavaScript runs. A calm screenshot can still hide broken landmarks or an unusable outline. Section navigation should reach meaningful headings with the keyboard and remain ordinary links without JavaScript; verify print when the page is a document such as the CV.
- Check that text does not overlap cards, nav, footer, or the back-to-top button, and that mobile has no horizontal overflow.
- Check contrast, especially orange text on light backgrounds and nav text in dark mode. Measure text on chrome glass against the rendered glass behind it, in all four themes, not against the token. Secondary and accent words on tonal cards use `--glass-ink-soft` and `--glass-ink-accent`, and a label inside a control inherits the control's ink.
- Check that reduced-motion users can still see all content.

## Screenshot Critique Ritual

For each meaningful direction, not every CSS adjustment:

1. Capture one representative route, state, and viewport.
2. Read it as a rushed research peer, a prospective student, an interested non-specialist, and a returning collaborator.
3. Mark anything visually loud but not meaningful, and anything important that is hard to notice.
4. Revise the same frame until the direction is clearer, not merely prettier.
5. Expand to boundary viewports and accessibility states only after the direction earns a checkpoint.
6. Before showing it, name one thing in your own render that is still wrong. A picture you cannot fault is one you have not looked at closely enough (after Cathryn Lavery's Diagram Design).
7. For a visible change that will ship, get a cold read: a person or a fresh agent who has only the picture and the visitor's question, and who answers with one word first (ship, fix, or start again) before giving reasons (after Hallmark and Taste Skill).
8. One observation is one sample of a rule. Before concluding, vary the width, including wider than the design (1920 and 2560 px), and the mode, the look and the state (after the observing method in the AI Website Cloner Template, used only on our own pages).

For sitewide passes, keep a temporary critique scratchpad and delete it before handoff, audit each public route at desktop, laptop, tablet, and narrow mobile widths, and move durable lessons back into this file so future sessions start smarter.

## Proportional Visual QA

Visual evidence matches the decision being made. Do not spend a release-sized test budget on a local taste question.

### Fast iteration: one design decision

- Reuse one already-running, owned localhost server. Do not rebuild Jekyll, restart Docker, or reconnect browser control for every CSS or copy adjustment.
- Inspect one affected route, one meaningful state, one representative viewport, and the relevant theme. Capture one screenshot per hypothesis, compare it with the last useful frame, then decide.
- Prefer the deterministic Playwright iteration lane and inspect its PNG under `.jekyll-cache/visual-qa/` directly; that unwatched directory keeps screenshots from waking Jekyll mid-critique. Browser control is for interactions the harness cannot reproduce or when Sirui needs a live tab.
- If browser capture stalls once, stop retrying and use the repository lane. Repeated browser setup and screenshot retries are not design work.
- The lane has a one-minute global budget. If it is unexpectedly slow, set `VISUAL_TIMINGS=1` once and fix the measured phase; if page work finished but Chromium teardown dominates, stop the loop and treat a persistent-browser worker as a separate harness task. Never speed up a capture by hiding assets the judgment depends on.
- With the owned preview on `4101`, a focused Research Focus pass is:

  ```powershell
  $env:VISUAL_ROUTE_IDS = "home"
  $env:VISUAL_ROUTE_HASH = "focus"
  $env:VISUAL_CAPTURE_SELECTOR = "#focus"
  npm.cmd run test:visual:iterate
  ```

### Checkpoint: prove the chosen direction

- After the direction looks worth keeping, run the affected route or small route set at the four standard viewports and both relevant themes. Add keyboard, reduced-motion, contrast, or interaction checks only when the change touches those contracts.
- The guarded checkpoint command requires an explicit route list and reuses the running preview:

  ```powershell
  $env:VISUAL_ROUTE_IDS = "home,project-website-revamp"
  npm.cmd run test:visual:checkpoint
  ```

### Release: prove the integrated site

- Run the full public, scene, legacy, build, crawl, and release gates only after the design diff is accepted and ready to publish. The four-viewport sitewide matrix is release evidence, not the inner design loop.
- A failed release gate routes back to the smallest responsible test, not to repeated full-suite runs after every fix.

## Acceptance Evidence

- Compare the same route, viewport, theme, and interaction state before and after the change, and name the visitor problem the result improves: comprehension, proof proximity, reading, state clarity, or recovery.
- Before judging changed canvas pixels, verify the intended state and a newly drawn visible frame. Focusing a control can scroll a paused renderer offscreen and leave valid pixels from the previous state. Restore visibility and wait for a frame before changing the design or a visual threshold. When the test clock is frozen, advance it inside the bounded frame wait; wall-clock polling alone cannot execute a queued draw.
- At checkpoint and release, inspect 1440x1000, 1280x800, 768x1024, and 390x1000 rather than extrapolating from one desktop screenshot. During iteration, use the smallest frame that answers the current question.
- Check light and dark themes when color or surfaces changed; check keyboard focus and reduced motion when interaction changed.
- Reject changes that introduce overlap, horizontal overflow, primary-media occlusion, broken links, console errors, or a weaker first-glance story.
- A design pass is complete when the affected route is clearer and its important states are verified, not when every surface has been restyled.

## Page Archetypes

- Homepage: editorial thesis and routing hub. It explains the intellectual thread and sends people to work, papers, writing, student info, or contact.
- Projects: evidence surface. Each card shows artifact, problem, venue or status, and where to click without a paragraph to parse. Projects with their own site link out to it instead of getting a second local page. Research stays the first, flat group; the site experiments nest under the website revamp (`parent:` in front matter), so a new site experiment names its parent and appears inside that deck. Nesting must not hide work (Sirui, 2026-10-19, on the Graphics Lab two decks down): a closed deck names what it holds on its face, each name a link to its page, and the lone top deck opens by default where the screen has room.
- Project detail: case study. Lead with the research question, contribution, artifact preview, venue, and links before author blocks or implementation detail.
- Publications: bibliography with orientation. The citation list stays authoritative and helps readers find selected or current work quickly. A rejection wall can celebrate hidden research failure when it stays rejection-only, keeps receipts close to each badge, and never becomes a leaderboard.
- Blog: research notebook with personality. Casual voice is welcome; vague dumping-ground copy is not.
- CV: utility page. Optimize for scanning, PDF access, dates, roles, and correctness over decoration.
- News: timeline. Short, dated signals that are easy to skim and do not fight the homepage updates section.

## Occam's Razor For UI

- Prefer the smallest change that makes the visitor's next decision easier.
- Remove a visual element if it does not clarify hierarchy, state, rhythm, or trust; remove the component before designing around its awkwardness.
- Do not add a new component when copy, spacing, or ordering solves the problem.
- Let repeated components carry consistency; reserve custom pages for genuinely different reading tasks.

## Responsive Layout

- Design the first viewport at several shapes, not one width, and test 1440x1000, 1280x800, 768x1024, and 390x1000 before calling a checkpoint or release done.
- On mobile, the first useful explanation appears before long media, author grids, or metadata blocks, and primary media is never covered: move an overlay below the map, globe, figure, face, or artifact, or collapse it.
- Fixed-format content needs explicit dimensions or aspect ratios so cards do not jump or crop meaningful diagrams.
- If a footer, floating button, or nav competes with reading on mobile, reduce its footprint or move it out of the way.
- Whitespace manages cognitive load: group related things, separate new ideas, and let the next step peek into view without dead air.
- Use page-type widths: narrow for long reading, medium for notebooks and lists, wide only when grids or diagrams need the room.
- Never animate a transform that grows past a full-width box on a narrow screen; it adds a horizontal scrollbar. Clip the axis or keep the motion inside.

## Footer And Global Chrome

- Sirui requested a miniature La Jolla footer on September 14. Let the authored landscape fill the viewport width and meet the bottom edge, with unobtrusive copyright inside it. Reveal building groups left to right as the footer enters view and reverse on upward scroll; keep the terrain present. Load it only near visibility; protect the AI surface, native scrolling, system reduced motion, and a composed fallback. Small screens may explore the coast horizontally instead of shrinking every landmark into illegibility. The DIB's third-floor light is a personal authored detail, not live occupancy data. Geometry, provenance, and evidence belong in the [footer brief](docs/la-jolla-footer.md).

- People in the coastal miniatures use their props (Sirui, 2026-10-18: "some human posture really weird and static"). A figure sits on a seat, plays on a court or walks a path, and its placement comes from the same numbers as the prop ([`bin/coastal_life.py`](bin/coastal_life.py)). Motion is a slow loop on the scene clock, with a composed still under reduced motion, Pause motion and automation. Judge intersections in a close render; the footer scale hides a stair into the surf.

- Keep page chrome quiet. The work should be louder than the frame.
- Brand-mark rules (flat silhouette before detail, low-contrast texture cues, category anchors at icon size) live in `docs/material-lite-revamp.md`.
- Search, theme, and back-to-top controls stay discoverable without covering content. The footer retains a quiet copyright line within the coastal composition. Sirui removed the al-folio credit, update-date line, and separate scene-control row on September 14. Sirui removed the footer link row (RSS, GitHub, email, AI profile) on 2026-09-06 as clutter; those destinations already live in the navbar format switch and the contact section. Keep the space between the last section and the footer to one section's worth of padding, not a stack of shell padding plus footer margin. A page whose header jumps to its last section (the AI profile's Sources) keeps that landing room inside the page itself, since the footer's height is not a layout contract.
- Page titles and descriptions sound written by Sirui, not generated by the theme.

## Blog Voice

- Blog copy can be casual, but it still tells readers why a note is worth opening.
- Use concrete nouns and research situations instead of generic "AI tools" or "cool stuff."
- A small playful interaction is fine when it rewards curiosity and does not block reading.
- Long research notes need generous line length, heading rhythm, and a clear next-read path.
- Pinned notes behave like starting-point cards: compact, with the same trust signals as normal posts, and the canonical list stays intact.
- What Don Norman's writing teaches a post (read December 8, 2026, from _The Design of Everyday Things_ and two of his 2026 essays; evolving):
  - Lead with the claim, then one line about yourself, then the example.
  - Example first, name second, principle third.
  - Tell it on yourself, and never blame the reader: when a step fails, say that nothing is broken and what the usual small causes are.
  - Show the whole machine before the steps, so the reader can predict and repair.
  - After every action, say what the reader should see.
  - Put each picture beside the words it explains, and give it a full-sentence caption that says what to notice.
  - “I” for stories, “you” for instructions; short paragraphs; a subhead every few hundred words.
  - End on one plain sentence that names one action.
  - A post should pass its own depth test: the title, one sentence and the first figure for five seconds; the pictures and captions alone for thirty; the text for five minutes.

### Telling it the way Don Norman would (December 8, 2026; an evolving reading, not a template)

Sirui set Don Norman's writing as the bar for every post: "both clear and also great to read" (December 7), and of the portfolio post's second version, "learn from great don norman" (December 8). The director's reading of what that writing does, paraphrased from _The Design of Everyday Things_ and Norman's 2026 essays, first applied to the portfolio post (`_posts/2026-12-07-build-your-portfolio-website.md`):

- Lead with the claim, then one line about yourself, then the example. Example first, its name second, the principle third.
- Tell failures on yourself and never blame the reader. When a step can fail, say so plainly: nothing is broken, and they did nothing wrong.
- Give the whole machine before the steps (a conceptual model), so the reader can predict and repair.
- After every action, say what the reader should see when it has worked (feedback).
- Put each picture beside the words it explains (mapping), and give it a full-sentence caption that says what to notice.
- "I" for stories, "you" for instructions. Short paragraphs, and a subhead every few hundred words.
- End with one plain sentence that names one action.
- A post practises its own advice: the title, the deck and the first figure work in 5 seconds; the pictures and captions alone tell it in 30; the text is the 5-minute version.
- Under the title, the deck (the post's `description`) says what the reader gets; the tags wait at the foot. Body leading on reading pages is 1.62.

## Conservative Inspiration Boundaries

- Stripe is a pattern reference, not a costume: crisp hierarchy, proof near claims, strong section rhythm, quiet controls, a clean sans-serif system with a monospaced accent only for labels, metadata, dates, and code-like signals, navigation that survives zoom and tablet widths, and a time-of-day control that stays small while the palette changes coherently. Do not borrow its gradient spectacle, sales posture, or company-site goals.
- AI in Design 2026 frames the moment: infinite output, craft, taste, tool fluency, role blur, and messy collaboration. Borrow the questions, not the tone.
- The site stays a personal academic portfolio with research credibility first.
- Give credit where credit is due. Cite inspiration, reports, talks, books, collaborators, and tools near the lesson they shaped, quieter than the main story.
- The October 2026 [YC design study](docs/design-reviews/2026-10-24/VIDEO_REVIEW.md) informed the identity, purpose, and attention questions above. Its practitioner critique is inspiration, not evidence of academic efficacy or a mandate to imitate startup pages; source coverage and original adaptation are recorded separately.

## Lessons From Susan Kare

Source: Susan Kare, [Designing Icons & Graphics for the Original Mac](https://www.youtube.com/watch?v=YEvLKzsEwMw), Startup School 2026 (Y Combinator), studied at Sirui's request on 2026-10-25. Credit her near any change that follows one of these.

- **Meaningful and memorable first** (her Paul Rand lesson). Settle the idea, and the form will follow. Before polishing a scene object or an icon, name what it should mean to a visitor. The site mark follows it: one orange that is also the sun setting into the Pacific, the same in the navbar, the tab and on the home screen, and the same on every visit, because a logo people have not yet learned is not one to play with (`docs/material-lite-revamp.md`, Brand Mark).
- **Just enough detail.** Give an icon or object a salient detail or two. Extra detail narrows who can see themselves in it (her reading of Scott McCloud's _Understanding Comics_). For the cartoon avatars, clean the faces and edges rather than adding realism. For plated food, show one or two telling ingredients that read at phone size.
- **Metaphor over product depiction.** An icon drawn as one particular device ages badly, as the floppy-disk Save did. Draw the idea instead.
- **Reassure during waits.** The Happy Mac said "everything is OK" while the machine started up. The loading sketch's honest, progressing pen has the same job, so keep it calm and friendly.
- **Never alarm.** A bomb that meant "system error" made a visitor fear an explosion. Error and fallback states stay calm and say what happens next.
- **Constraints are creative.** Design within the frame-time, byte and compile budgets, not around them.
- **Draw small icons on their grid.** A vector shrunk to 16 px blurs its finest detail. Put thin lines on whole pixel rows, give a leaf or stem at least one solid pixel, and inspect the 16 px result magnified before shipping it.
- **Iterate a lot, and show a few options.** Offer two or three directions for a big design choice, then refine. Requests and placeholders are good starting points.
- **A little motion.** Motion that repeats stays subtle, so it never grows irritating; the coffee ring's soft settle is an example.
- **Few fonts, used well** (Paul Rand, via Kare). Keep the type system small.
- **Nest the complexity** (Alan Kay, via Kare). Not everything sits at one level; detail appears when it is wanted.
- **Make it visual.** Show, don't tell, in the build diary and on project pages.

## Lessons From Ten Agent Design Skills

Source: ten public design skills written for coding agents, studied at Sirui's request on 2026-12-07: [Hallmark](https://github.com/Nutlope/hallmark) (Together AI), [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (Next Level Builder), [Taste Skill](https://github.com/Leonxlnx/taste-skill) (Leonxlnx), [Scroll World](https://github.com/oso95/scroll-world) (cyw), [Jakub Krehel's skills](https://github.com/jakubkrehel/skills), [Frontend Slides](https://github.com/zarazhangrui/frontend-slides) (zarazhangrui), [Diagram Design](https://github.com/cathrynlavery/diagram-design) (Cathryn Lavery), [Archify](https://github.com/tt-a1i/archify) (tt-a1i), the [AI Website Cloner Template](https://github.com/JCodesMore/ai-website-cloner-template) (JCodesMore) and [Stitch Skills](https://github.com/google-labs-code/stitch-skills) (google-labs-code). The commits read, what was not read, where the ten disagree and the full reasoning are in [the study](docs/design-reviews/2026-12-07/DESIGN_SKILLS_STUDY.md). They change weekly, so read them again before the next sitewide pass, and credit the maker near any change that follows one of these.

- **Sort before borrowing.** A rule that protects someone's reading (meaning, legibility, access, honesty) is not taste: take it as written and measure it. A default from another kind of site (a company landing page, a product app, a slide deck) keeps its reason and changes its number. A rule that would make this site look like every site that follows it is refused, with a note on what we do instead.
- **The swap test.** Put another researcher's name on the page. If nothing looks wrong, the page is not Sirui's yet. (After Hallmark's mirror test and Taste Skill's rival-name test.)
- **What makes a page his**, as a checklist for that test: a place and not a pitch (the coast, the house, the hour); evidence and credit, including the rejections; things a visitor can pick up; plain words in his own voice; one orange.

Taken as written, because they are measurements:

- **A floor for type.** Nothing a visitor must read is under 12 px. Each heading level is visibly larger than the one under it, and a title is never smaller than its own metadata (Taste Skill, Hallmark, Jakub Krehel).
- **Contrast for each job.** Check every colour in every job it does, on rendered pixels after translucency is blended, in each of the four modes and six looks: text 4.5:1; large text, meaningful marks, control edges and focus rings 3:1; text read at length aims for 7:1 (Diagram Design, Taste Skill). A brand colour used as text is darkened on its own hue until it passes.
- **Ration the orange.** One or two orange things on a screen, far under 5% of its pixels (Hallmark, Diagram Design).
- **How often it is seen decides how much it moves.** A control used all day is instant, or at most 150 ms on opacity or colour. Leaving takes 60 to 75% of arriving. A popup grows from what opened it, from 0.96 or more (Jakub Krehel).
- **Name what moves.** Never `transition: all`. Transitions for anything a visitor can reverse, keyframes for one-shot entrances, and the hidden starting state lives inside the keyframe so the content shows if the animation never runs (Jakub Krehel). Hover styles sit inside `@media (hover: hover)`.
- **A change of look or hour does not smear.** The hour already changes as one view transition, the water edge. Anything that changes the palette outside that path switches transitions off for two frames (Jakub Krehel).
- **Targets and focus.** At least 24 by 24 CSS px, 44 on touch; a 2 px focus ring, offset 2 px, 3:1, shown at once; `dvh` rather than `vh` for anything as tall as the screen (WCAG 2.2, as restated by UI/UX Pro Max and Hallmark).
- **The still frame carries every fact.** Hover, motion and click add nothing a screenshot would lose. A number says whether it was observed or is illustrative, and a snapshot says its date (Diagram Design, Archify).
- **A label is data.** Never delete one to make room: move it, reroute the line, then shorten it. A hand-drawn wobble distorts shapes and never words (Archify, Diagram Design).
- **Say only what was checked.** "Automated checks passed; not visually reviewed" unless someone looked; a check that was not run is "not verified", never a pass (Archify, Jakub Krehel).

Taken in translation:

- **The eyebrow test** (Hallmark). Delete the small label above a heading; if no fact is lost, it was decoration. Section labels stay, since they help scanning, but each one carries a fact its heading lacks.
- **Bounce belongs to toys.** Three of the ten ban overshoot outright. Here menus, panels, cards and navigation settle without it, and the mug, the record, duh and P keep the `playful` spring. `playful` never appears on chrome.
- **A screen to itself** applies to the home page's first screen only (Taste Skill). Reading pages run as long as the reading needs; when a speaking screen overflows, cut or split, and never shrink the type (Frontend Slides).
- **Camera grammar for guided moves in the house** (Scroll World): a leg ends in a slow forward drift and the next begins with it; never reverse across a join; slow down where a caption can be read.
- **Texture by where people read.** A look's texture is as strong as it wants where nobody reads; under running text it keeps the contrast contract and does not move.
- **Machine habits in copy** (Taste Skill). Agents write most first drafts here, so watch for them: more than one "X. Y." heading on a page, more than two "X, not Y" contrasts, virtue words standing in for facts. Banning one device breeds its neighbour. The signature copy locklist is exempt.

Refused: bans on Inter and lists of worn-out typefaces, a ban on violet, bans on drawn pictures, 3D, texture and captions, dealt palettes and layouts, a required animation on every page, scroll-scrubbed film, labels under 12 px, a look chosen from a product-type table, and copying another site's text, fonts or images. The reasons are in the study. Anything in a skill that changes the agent or the machine (hooks, installers, uploads, paid services) is never run.

## Surfaces And Light In 3D

Source: a Red Note video Sirui sent on 2026-12-07, asking why 3D made with AI tools looks fake. Its answer, in my words: polygon counts are rarely the problem; plastic surfaces and flat light are. The lesson holds for the 3D home, the desk mug and every drawn look built on them.

- **Every surface varies at the small scale.** One roughness number over a whole object is what plastic looks like. Glaze pools and thins, wood and stone wear at their edges, glass carries smudges. Give each material a roughness map and a fine normal map, procedural or baked on the PC, so highlights break up the way they do on real things.
- **Light comes from somewhere, and shadows touch.** A key light with a direction and soft shadows, occlusion in creases and corners, and a contact shadow wherever an object meets what it stands on. An even fill with no direction makes things float.
- **Leave the dark dark.** An exposure tuned so that nothing is dark flattens the picture; the video reports that letting its shadows go dark (from about one percent of dark pixels to well over half) is what made its scene read as real. Measure it: count dark pixels in a capture before and after a change. Dark is not gloom: Sirui wants the home calm and beautiful, so the dark stays soft and the light warm.
- **Check against a reference render.** Compare with a path-traced study of the same view (Blender on the PC) under the same eye, lens and hour, as the November 20 lesson in `docs/what-sirui-wants.md` says.

## Tools For Things That Move

Thirteen public repositories Sirui sent on 2026-12-07 (from a Red Note post) for later motion work: moving slides, explainers, anything that moves. They are a reference, read on 2026-12-07. Nothing from them is installed, downloaded or run without his yes, and the site's own springs (`_sass/_springs.scss`, `assets/js/site-motion.mjs`) and the Motion rules above come first. Licences are as their pages showed them that day.

| Tool                                                                                                   | What it is                                                                                                          | Reach for it when                                                                                           |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [HyperFrames](https://github.com/heygen-com/hyperframes) (HeyGen, Apache-2.0)                          | Renders HTML compositions (CSS, GSAP, Lottie, Three.js) to MP4 frame by frame through headless Chrome and FFmpeg    | An explainer clip or moving slide made from the site's own HTML and Three.js; the closest fit to this stack |
| [Remotion](https://github.com/remotion-dev/remotion) (its own licence; some companies need a paid one) | Videos written as React components and rendered to MP4                                                              | A React project needs programmatic video; read its licence first                                            |
| [Rough.js](https://github.com/rough-stuff/rough) (MIT)                                                 | A small library that draws sketchy, hand-drawn shapes and paths on canvas or SVG                                    | Hand-drawn diagrams in a post, or a drawn look's charts (it draws still shapes; the motion is ours)         |
| [line-art-animation](https://github.com/JDhruv14/line-art-animation) (MIT)                             | An agent skill and TypeScript library for SVG ink figures that walk and react, with frame capture to video          | Ink characters and small scenes; ideas for Duh in the drawn looks                                           |
| [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) (MIT)                                        | Twelve interface controls with anime-style reactions: squash and overshoot, smoke puffs, impact bursts              | A playful moment of feedback, where the restraint rules above allow one                                     |
| [Lottie](https://github.com/airbnb/lottie-web) (Airbnb, MIT)                                           | Plays After Effects animations exported as JSON, on SVG or canvas                                                   | Someone hands us After Effects work                                                                         |
| [Three.js](https://github.com/mrdoob/three.js) (MIT)                                                   | The WebGL and WebGPU library the 3D home is built on (r164 here)                                                    | Already in use                                                                                              |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) (LGPL, with optional GPL parts)                             | Encodes, converts and filters audio and video                                                                       | Turning captured frames into MP4 or WebM                                                                    |
| [OpenScreen](https://github.com/getopenscreen/openscreen) (MIT)                                        | A desktop screen recorder that turns a take into a polished demo with zooms and captions                            | Recording a walk through the site for a post or a talk                                                      |
| [Scarlet](https://github.com/Forward-Future/scarlet) (Forward Future, MIT)                             | A desktop video editor in which agents edit the cut list, captions and motion templates                             | Cutting a talk or demo recording                                                                            |
| [video-use](https://github.com/browser-use/video-use) (Browser Use, MIT)                               | Edits raw footage with a coding agent into a finished cut with subtitles; its transcription needs an ElevenLabs key | Only with his yes, because the footage would go to an outside service                                       |
| [Blender MCP](https://github.com/ahujasid/mcp-for-blender) (GPL-3.0)                                   | Lets a language model run Python inside Blender to build scenes and render                                          | The PC already scripts Blender directly; a bridge like this only with his yes                               |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) (MIT)                                           | Design guidance for coding agents, studied in "Lessons From Ten Agent Design Skills" above                          | Not an animation tool                                                                                       |

## Process Artifacts

- A project page or blog post about the website teaches the design process, not just the screenshots: before/after evidence, the critique loop, and what changed because of taste rather than because it was possible.
- Process writing is reusable by students: include the heuristics, prompts, constraints, and reflective-practice lessons that helped the work improve, and let them inspect the method (preview a central heuristic file before asking for a download).
- When using AI coding help, describe the human design judgment and review loop. The agent is part of the workflow, not the author of taste.
- For model-to-model re-review, hold the brief, viewports, interaction states, and acceptance rubric steady. Record the model and effort, commit, attempted change, what was kept or reverted, and comparable evidence; attribute the outcome to model, prompt, retained context, implementation history, and human critique together.

### Reflective Practice

For architecture, an unfamiliar drawn style or a substantive page redesign, put a framed concept beside the same view from the running site. Choose what the concept asks the implementation to achieve. It might be the way an oak horn catches light, a line of brushwork that follows the rock, or the way one figure guides the reader to the next paragraph. Judge the result at the visitor's actual distance, viewport and input. Sirui adopted this game-development approach after the cliff listening-room study. [Creative direction and example](docs/creative-direction.md#from-a-visitor-view-to-a-playable-design).

Start with an observation, separate it from your interpretation, and choose a change that can produce an observable benefit. During the work, inspect the result and revise the move if it misses the intended effect. Afterward, record what improved, what remains uncertain, and the next decision. A sentence or two is enough for a small fix; a substantial experiment can retain comparable captures and measurements in its existing evidence record.

Use this small decision record inside the existing experiment or review note, not a parallel checklist:

| Decision        | Operational question                                                 | Evidence to keep                                                                                                                              |
| --------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep            | Is the purpose already served?                                       | The working behavior or observed benefit; do not relabel existing restraint or native scrolling as unfinished work.                           |
| Adjust          | Which specific visitor misunderstanding or friction warrants change? | Separate the observation from interpretation; choose one bounded route/state and a comparable baseline.                                       |
| Validate        | Did the change help the intended reader and preserve the identity?   | Actual task/paraphrase feedback when available, matched renders, and relevant responsive, loading/error, keyboard, and reduced-motion states. |
| Remove or defer | Is the purpose unclear, the cost too high, or evidence missing?      | The tradeoff, Sirui's decision, and a concrete revisit trigger in the existing backlog.                                                       |

Reviewer taste and simulated audience readings generate hypotheses; they are not user evidence. Ask a relevant reader what they understood, what felt specific to Sirui, and where they would go for their own task. A successful paper lookup matters when that is the task, not as the universal homepage goal. Technical passes establish their named contracts, not comprehension, recall, trust, or conversion. Change one meaningful variable at a time and stop when the bounded question is answered.

- Preserve what already works. If a reader values the writing, investigate links, semantics, freshness, and access before rewriting the voice. A private compliment is a useful qualitative signal; it is not permission to publish a testimonial or evidence of a ranking increase.
- Discovery claims must agree across visible copy, structured data, machine views, and downloads. Use actual collection membership and known dates; omit unsupported precision. For a format refresh, regenerate affected public formats from the canonical record and check the actual output's fields, links, and rendered pages. Label a manually maintained snapshot when the current web record has moved on.
- Before treating a missing editable source as a blocker, check repository history and available connected sources within the task's scope. Keep recovered private documents, account metadata, and private source identifiers outside the public projection; retain only public content and redistributable dependencies.
- Match evidence to the claim. A resolved anchor proves navigation; a readable outline and keyboard check support accessibility; a valid build proves generation. Search visibility needs observations over time, such as indexed pages, relevant queries, impressions, clicks, and useful inquiries. Passing local checks cannot establish popularity or AI recommendation frequency.
- Promote the smallest reusable lesson into the owning heading and existing skill. Keep the incident details and failed attempts in the evidence record. Validate the skill's references, then try a realistic task when a behavior change warrants it; passing a frontmatter check alone does not show that the guidance improves decisions.

#### Continuing And Handing Off

Close a bounded pass by reconciling the current implementation and evidence with the existing handoff and backlog. Historical checkboxes, parked worktrees and an older model's plan are custody, not a fresh task list. Distinguish completed work, observed defects, missing evidence, unbuilt features, personal decisions and deferred experiments; do not call them all unfinished polish.

- Review retained attempts before handing a known defect to a future model. Try a new plausible bounded repair when it can test an unresolved hypothesis; record the result and continue while a changed hypothesis can be tested usefully. Stop when the question is answered, or the viable next step needs unavailable evidence or a larger experiment whose cost/risk is disproportionate to the current benefit. Repeating a rejected attempt or an already-passing matrix, or tuning without a criterion, is not progress.
- Each open item needs the affected route/state, observation, retained attempt/evidence, reason it remains open, and one next decisive action with acceptance criteria or a revisit trigger. "A smarter model can fix it" is not an actionable handoff.
- A successor is an independent critic. Keep, revise or remove based on the same goal and comparable evidence; no change quota is required. Refine the operational question when evidence warrants it, make changed assumptions visible, and preserve Sirui's identity, factual record, locked copy and privacy decisions.
- Keep current status in the owning handoff; promote only a reusable decision procedure into these heuristics or an existing skill. Carry private-report locations as local pointers without copying credentials or audience data into public documentation.

## Maintenance And CI

- Formatter drift is design debt. Pin formatter versions locally and in CI so the same file does not pass on one machine and fail on GitHub.
- Treat generated or vendored third-party bundles as dependencies. Exclude them from project-specific static analysis instead of hand-editing minified or generated code.
- Demo content that exists only to show theme features stays unpublished until it becomes part of Sirui's real story.
- When adding or changing a document format, find existing positive and negative checks for visible links, head alternates, and data equivalence. Run the whole affected journey and equivalence matrix before publishing; a route-only capture leaves those contracts untested. After a fail-fast stop, exercise the remaining cases.
- Keep visual QA in three explicit lanes: `test:visual:iterate` for one fast screenshot, `test:visual:checkpoint` for explicit affected routes, and `test:visual` for release. Never make the fastest lane silently start a Jekyll server or expand to the full route matrix.

## Live Review Corrections — September 2026

Default to 2D on every viewport; remember a deliberate session choice. Sirui is an adult man with long swept-back hair and glasses, not a doll with paired hair lobes. The onsen pose faces the ocean. Build the Pacific, cliffs, and exterior as actual geometry; never put an illustration or photo behind the room. Focus the public scene on Realistic. Sirui deferred the three art directions to a future GPT-7 attempt; its comparison criteria and revisit trigger live in the design experiment backlog. Image-derived splats remain a separate local study.

The home is a quiet inhabited place, not a control panel. Choose a new character on refresh; keep the daily rhythm automatic. Keep only look-around beside the 2D/3D switch; use automatic motion and system reduced-motion preferences. Authoring controls remain private. Sirui's capybara beach-party print stays on the wall for every avatar; self-portraits remain authoring studies. Model the cave within continuous inland terrain above a cliff, with the beach at its foot and ocean beyond; a freestanding platform does not communicate that relationship. Model quality is judged in close-up and in the page, not by whether a GLB loads.

Rooms need recognizable use and spatial character: a gym has a rack, barbell, bench, storage, and clear exercise space. Fit furniture into carved alcoves and soft divisions, and frame the activity without foreground shelving hiding it. Compare human faces and hair silhouettes with the supplied character studies, including profile views. An organic scene edge must finish fading inside all four canvas boundaries; inspect the actual composited pixels and keep canvas/container dimensions equal at narrow widths.

When a layout drops a card, remove its theme-specific surface and shadow rules too. Editorial metadata may align with the text edge on a transparent surface; text inside a painted container needs actual insets. At narrow widths, stack label/value rows instead of squeezing three facts into tiny columns. Inspect the page gutter at intermediate widths too: a wide desktop container should not collapse into a thin 15 px edge on a laptop. The homepage keeps a 20–32 px minimum gutter before its centered desktop margin takes over.

Selected work should introduce the question and project name before asking a visitor to inspect a research diagram. Use small, uncropped figures beside concise text on the homepage; the case study provides the full-size evidence.

### Inhabited miniature: section and likeness checks

For the coastal home, judge the section before lighting: floors connect by traversable stairs; the house is embedded in a continuous mainland cliff; the beach meets its foot. Compare the actual Blender mesh and the browser exterior. Hiding a roof must not erase the mountain behind the rooms. Preserve one shoreline for beach, shoaling and surf.

Judge Sirui's likeness in front, profile and full-body model renders, then at homepage size during an activity. Keep his long black hair, glasses and clean-shaven adult male identity. A flattering single angle, identity metadata, or a passing loading test does not establish likeness. Check garment continuity, jaw and brow proportions, ear visibility, hand contacts and the silhouette of the hair. Scene evidence and source studies live in `docs/evidence/coastal-section/` and `artwork/coastal-home/`.

## September 14: approved reading enhancements

Use local project thumbnails for selective hover/focus previews. DesignWeaver's selected interface figures gain a lens and a direct full-image link; its compact sticky explanation stacks below desktop width. Supplementary materials can sit in a native disclosure styled as a folder, while essential links stay directly available. All project thumbnails retain their original color in every interaction state (Sirui's September 28 correction). The Website Revamp comparison uses matched actual Connect captures at the same viewport, theme, and section position. Credit Aceternity and React Bits as interaction references; the implementation uses this site's Jekyll, CSS, and JavaScript.

The current implementation and defects corrected during review are recorded in [the coastal refinement evidence](docs/evidence/coastal-refinement-2026-09-14/README.md). Generated references, Blender renders, and browser screenshots are distinct kinds of evidence. Film-quality realism remains an art-direction target, not a measured claim about a working WebGL scene.
