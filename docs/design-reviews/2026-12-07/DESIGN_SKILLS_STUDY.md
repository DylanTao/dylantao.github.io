# Ten agent design skills, read for what is Sirui

Prepared 2026-12-07 by Claude (Fable 5.2) on the PC, at Sirui's request. This is the dated study and its reasoning. The short, reusable lessons live in [WEBSITE_DESIGN_HEURISTICS.md](../../../WEBSITE_DESIGN_HEURISTICS.md) under "Lessons From Ten Agent Design Skills"; unproven ideas are queued in [design-experiment-backlog.md](../../design-experiment-backlog.md).

## The request, in his words

> here are some sorta design heuristics you can learn from and leverage to critique and iteratively improve our website design fruther. feel free to taker note and record them as they are proablay evolving and self-imrpvoing sjut like we do, but alsoo don't just take wwhatever they have, we still want a sirui-ness of our website, thoughour website taste and design and style should eovlve, we should always think hard what is sirui and what we should adapt and what wouldn't work as god, also still be bold and willin to explore new design possibility as well as adapt good design wisdom

So there are four jobs: learn from them, record what was learned in a way that can be updated, sort every borrowed rule by whether it is Sirui, and stay willing to try something new.

## Sources and honest coverage

All ten are public repositories of "skills": instruction files written for coding agents. Four Opus readers studied them over the network on December 7 and wrote an account of each in their own words. Nothing was cloned, installed or run, and nothing about this machine or this site was sent anywhere. The instruction files were treated as material to study, not as instructions to follow.

| Skill                                                                                  | Maker                                                         | Read at commit (date)    | Licence    | What it is for                                               |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------ | ---------- | ------------------------------------------------------------ |
| [Hallmark](https://github.com/Nutlope/hallmark)                                        | Together AI                                                   | `04977e1` (Nov 11, 2026) | MIT        | One landing page per prompt, with a linter and a cold review |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)               | Next Level Builder                                            | `10228aa` (Dec 7, 2026)  | MIT        | A searchable table from product type to style and rules      |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill)                                 | Leonxlnx                                                      | `952435f` (Nov 26, 2026) | MIT        | Company websites, with a copy layer and a blocking checker   |
| [Scroll World](https://github.com/oso95/scroll-world)                                  | cyw                                                           | `71cc36d` (Jul 29, 2026) | MIT        | Scroll-scrubbed flights through generated scenes             |
| [Jakub's Skills](https://github.com/jakubkrehel/skills)                                | Jakub Krehel                                                  | `0a657ea` (Dec 6, 2026)  | MIT        | Motion, polish, type, colour and access for product UI       |
| [Frontend Slides](https://github.com/zarazhangrui/frontend-slides)                     | zarazhangrui                                                  | `9906a34` (Jun 23, 2026) | MIT        | HTML slide decks chosen from three rendered previews         |
| [Diagram Design](https://github.com/cathrynlavery/diagram-design)                      | Cathryn Lavery                                                | `bba73a8` (Dec 6, 2026)  | MIT        | Editorial diagrams as inline SVG, machine-checked            |
| [Archify](https://github.com/tt-a1i/archify)                                           | tt-a1i                                                        | `fb0725d` (Dec 6, 2026)  | Apache-2.0 | Interactive architecture diagrams and explainer pages        |
| [AI Website Cloner Template](https://github.com/JCodesMore/ai-website-cloner-template) | JCodesMore                                                    | `14085f8` (Nov 26, 2026) | MIT        | Rebuilding an existing page as local code                    |
| [Stitch Skills](https://github.com/google-labs-code/stitch-skills)                     | google-labs-code (not an officially supported Google product) | `7a82e1b` (Dec 5, 2026)  | Apache-2.0 | Skills around the Stitch screen generator and DESIGN.md      |

**Not read in full.** Hallmark: 48 of its 49 theme files and most page-shape files. Taste Skill: the section recipes (about 20,000 words) and the older variants now kept in a separate repository. Jakub's Skills: the accessibility files on focus, forms and ARIA, most colour files, and the references of the eight procedure skills. Scroll World: the batch scripts. Frontend Slides: 33 of 34 template design documents. Diagram Design: about 40 of 54 type files and the checker scripts. Archify: most renderer contracts and its 49-round journal. UI/UX Pro Max: the font and icon catalogues and most framework files (the three.js file was read). Stitch: the framework-conversion skills. The cloner was read whole.

**The readers' full accounts** (about 130 KB, each with section 3 "checkable rules" and section 7 "critical read") are on the PC at `C:/dev/site-takeover-worktrees/tools/notes/design-skills/`. They are working notes, so they are not in this repository.

**What was deliberately not done.** Several of these skills ask an agent to do things that are not design: register a hook that runs when the agent stops, write into the agent's settings or global rules file, check a publisher's update manifest, file GitHub issues, upload frames or code to a vendor, install tools, or spend money on paid generators. None of that was followed, and none of it should be adopted with the design ideas.

## How to read them again

These repositories change weekly; three of the ten had commits within a day of this study. Before the next sitewide design pass:

1. Compare each repository's head with the commit in the table and read its changelog.
2. A new **measured rule** (a ratio, a duration, a size, a failure it prevents) is worth testing here.
3. A new **ban** is fashion until it comes with a reason that applies to a personal research site.
4. A new **agent behaviour** (hook, installer, upload) is not ours to run.
5. Update the table's commits and add what changed under a new dated heading in this file.

## The test: what is Sirui

The site's spine is "Less, but more Sirui": lively, fun, unmistakably personal and intentionally designed, with fewer things competing for a visitor's limited attention. Its Decision Order puts research meaning, credit and access first and atmosphere last. From what he has asked for over the past months, five things make a page his:

1. **A place, not a pitch.** La Jolla's coast, the house in the cliff, the hour of the day.
2. **Evidence and credit.** Proof near the claim, credit near the lesson, honest numbers, including the rejections.
3. **Things you can pick up.** A mug that spills, a record that plays, a companion that wanders. Play is an invitation, never a toll gate.
4. **Plain words in his own voice.** Including lowercase blog titles and a blog called "field notes".
5. **One orange.** The fruit that is also the sun going into the Pacific.

Every borrowed rule was sorted with three questions:

- **Does it protect someone's reading?** (Meaning, legibility, access, honesty.) Then it is not taste. Take it as written and measure it.
- **Is it a default from another kind of site?** (A company landing page, a product app, a slide deck.) Then keep the reason and change the number.
- **Would following it make this site look like every other site that follows it?** Then refuse it, and say what we do instead.

And one test borrowed from two of the skills (Hallmark's "mirror test", Taste Skill's rival-name test) turned on ourselves, the **swap test**: put another researcher's name on the page. If nothing looks wrong, the page is not Sirui's yet.

## Taken as written

These are measurements. Each is credited to where it was stated most clearly.

**Reading and type**

- Nothing a visitor must read is under 12 px; body starts at 16 px. (Hallmark, Jakub, UI/UX Pro Max all agree; our metadata role is 14 px.)
- Lines of 45 to 75 characters, line height 1.5 to 1.65 and up to 1.75 on reading pages. (Ours: 68 characters, already kept.)
- Each heading level is visibly larger than the one under it, by about 1.2 to 1.3 times (Taste Skill). A title is never smaller than its own metadata.
- `text-wrap: balance` on headings, `pretty` on paragraphs, `tabular-nums` on any number that changes or is compared (Jakub, Hallmark).
- Few sizes. Diagram Design calls any size outside its ramp "a bug"; our ramp is the five type roles.

**Colour and contrast**

- Contrast is checked for each colour in each job it does, on rendered pixels, after any translucency is blended, in every mode and every look (Diagram Design's contract; our own rule for chrome glass says the same). Text 4.5:1. Large text, meaningful marks, control edges and focus rings 3:1. Text people read at length aims for 7:1 (Taste Skill; Hallmark's target).
- A brand colour used as text is darkened on the same hue until it passes, instead of accepting a faint label (Diagram Design). Our orange stays a mark; a warm text colour would be a darker orange ink.
- An identity accent is rationed: one or two things on a screen, well under 5% of its pixels (Hallmark, Diagram Design).
- Dark is derived, not inverted: raised surfaces are lighter than the canvas, never darker, and the accent loses a little saturation (Hallmark).
- State is never carried by colour alone (Archify, UI/UX Pro Max).

**Motion**

- How often something is seen decides how much it moves. A control used all day is instant, or at most 150 ms on opacity or colour. Expressive motion is for rare moments (Jakub).
- Leaving is quicker than arriving: an exit takes 60 to 75% of the entrance (Jakub, Hallmark, UI/UX Pro Max).
- A popup grows from what opened it, never from the centre, and from 0.96 or more, never from 0.95 on a large surface (Jakub).
- Name the properties that move; never `transition: all` (Jakub, Hallmark).
- Transitions for anything a visitor can reverse, keyframes for one-shot entrances, and the hidden starting state lives inside the keyframe so the content shows if the animation never runs (Jakub). This is the mechanical form of our own "Motion never gates visibility".
- When the palette changes, colours must not smear across the page. Jakub switches transitions off for two frames. Our hour already changes as one view transition (the water edge), which is the better answer here; his recipe is for anything that changes the palette outside that path, such as a change of look.
- Anything that moves for more than five seconds can be paused (WCAG 2.2.2, restated by four of the ten). Our Pause motion switch does this; every new loop must be wired to it.
- Hover styles sit inside `@media (hover: hover)` so a touch does not latch them on (Jakub).
- New motion is reviewed at a tenth of its speed before it ships (Jakub).

**Targets and focus**

- Targets are at least 24 by 24 CSS px (WCAG 2.5.8), 44 px on touch, 8 px apart (UI/UX Pro Max, Jakub, Taste Skill).
- The focus ring is 2 px, offset 2 px, 3:1 against what is behind it, and appears at once (Hallmark). A sticky bar never covers the focused control.
- Full-height things use `dvh`, not `vh`, so a phone's address bar does not cut them (Hallmark, Stitch, UI/UX Pro Max).

**Figures and data**

- The still frame carries every fact. Motion, hover and click may add nothing a print or a screenshot would lose (Diagram Design, Archify).
- Numbers say whether they are observed or illustrative, and a snapshot says its date (Archify).
- Time is drawn in proportion; a long quiet gap is a marked break that says how much was left out (Archify).
- Bars start at zero. Series differ by line style as well as hue. A chart has a table and a sentence behind it (UI/UX Pro Max, Hallmark, Diagram Design).
- A label is data: never delete one to make room. Move it, reroute the line, then shorten it (Archify). An arrow's label sits on a mask clear of the line (Diagram Design).
- An SVG figure has `role="img"`, a title, and one sentence about its content rather than its geometry (Diagram Design).
- A hand-drawn wobble distorts shapes and never text (Diagram Design). This matters for the pencil and paint looks.

**The 3D canvas**

- Pixel ratio capped at 2, the loop paused in a hidden tab, the canvas labelled, reduced motion stopping anything that moves by itself, and only a few live WebGL contexts on a page (UI/UX Pro Max's three.js file; Taste Skill's budget says four).

**Honesty**

- No invented numbers, quotes or success messages. A missing fact is a visible blank (Hallmark, Taste Skill, Stitch).
- Say "automated checks passed; not visually reviewed" unless someone looked (Archify). A check that was not run is "not verified", never a pass (Jakub).

**Review practice**

- A cold read: someone with no build context sees the first screen, then the finished page, and answers with one word before anything else (Hallmark, Taste Skill).
- Name one defect in your own render before showing it (Diagram Design).
- One observation is one sample of a rule. Vary width, including wider than the design, and state, input, mode and look before concluding anything (the cloner's method, used on our own pages).
- Compare at the same viewport, scroll position and state after fonts and media settle. Fix geometry first, then missing layers, type, crop, and last spacing and motion (the cloner).
- The cheapest fix wins: delete, use the platform, reuse a token, correct a value, and only then add (Jakub). A consistent house convention is not a finding; the same detail done two ways is.

## Taken in translation

The reason is kept; the form changes to fit this site.

- **The eyebrow test** (Hallmark): delete the small label above a heading; if no fact is lost, it was decoration. We keep section labels, because the heuristics already say they help scanning, but each one must carry a fact its heading lacks. The form is the open question. Our tracked capitals in a monospace face were borrowed from Stripe as a pattern, and two of the ten now name exactly that form as what every generated page does. See "Plain-word labels" in the backlog.
- **No bounce** (Jakub, Hallmark, Taste Skill): here, bounce belongs to toys. Menus, panels, cards and navigation settle without overshoot. The mug, the record, duh and P keep the `playful` spring, because a toy that does not bounce is not a toy. The rule that follows: `playful` never appears on chrome.
- **One section per screen** (Taste Skill): only for the home page's first screen, where the claim, the person and the ways in should hold the screen alone. Reading pages run as long as the reading needs.
- **Scrolling moves one chosen thing** (Taste Skill, Hallmark): this is our bounded cinematic motion, with one addition: one scroll-linked scene per page, named in that page's intent record.
- **Camera grammar** (Scroll World): for guided moves in the house (arriving in full screen, "Find your way", the first walk), a leg ends in a slow forward drift and the next begins with it; the camera never reverses across a join; it slows where a caption can be read; the first caption greets and leaves, the last arrives and stays. The scroll-scrubbed film and its paid generators are not adopted.
- **A style written down as a system** (Frontend Slides' design documents, Stitch's DESIGN.md): one short contract for each of the six looks, with every value named, numbered and given a job, and the words checked against the tokens so they cannot drift. This would give Codex, Opus and Fable the same vocabulary.
- **Show the real thing in a preview** (Frontend Slides): the Style strip already renders the house in each look; a labelled swatch is never enough.
- **One thing a page is remembered by** (Hallmark's "signature", Frontend Slides' persistent mark): each look should make one move on the reading pages beyond paper and a heading face. See the backlog.
- **Copy budgets** (Taste Skill): agents now write most first drafts here, so its list of machine habits is a useful mirror: one "X. Y." heading a page, two "X, not Y" contrasts at most, no virtue words standing in for facts, and a warning that banning one device breeds its neighbour. The signature copy locklist is exempt; those lines are his.
- **Texture budget** (Hallmark): not its numbers, which would erase the drawn looks, but its order: a texture may be as strong as the look wants where nobody reads, and under running text it leaves the contrast contract intact and never moves.
- **Speaking pages and reading pages** (Frontend Slides' density modes): the home page and project openers speak; publications, the CV and posts are read. When a speaking screen overflows, cut or split. Never shrink the type.
- **Say what was cut** (Diagram Design's fidelity ledger): when a figure, summary or list drops something, it says so.

## Refused, and what we do instead

- **Bans on Inter and lists of worn-out typefaces** (four of the ten). They test where a face has been seen, not whether it serves, and the lists disagree and date quickly: one warns against a face and then ships it. The heuristics already say not to swap Inter merely to appear distinctive. If the site ever gains a display voice, it should be his own hand.
- **No violet** (Taste Skill). Evening here is moonlit lavender because the coast at night is.
- **No drawn pictures past icon size, 3D only when the product is 3D, texture nearly invisible** (Hallmark). The house and the drawn looks are the identity.
- **No captions under pictures** (Taste Skill). Research figures need them, and credit sits near the lesson.
- **Dealt palettes, themes and layouts** (Hallmark, Taste Skill). That gives variety without an author.
- **Small motion on every component, and a required "moment" on every page** (Stitch's taste-design, Taste Skill). Stillness is allowed here.
- **A page that is a scroll-scrubbed film** (Scroll World). No scroll hijacking, no rented generation; the house is drawn and rendered here.
- **Labels of 7 to 9 px** (Diagram Design, Archify). Our floor is 12.
- **A look chosen from a product-type table** (UI/UX Pro Max). "Portfolio/Personal" is one row of 194; a person is not a row.
- **Copying another site's text, fonts or images** (the cloner's build step). Only its way of observing is used, and only on our own pages or to learn a principle.

## Where the ten disagree

Read together, they show that most of their taste is one studio's taste:

- One requires motion on every page; another says a still theme should not move at all.
- One says shadows are out; another uses shadows for elevation and borders for structure.
- One ships a dark canvas with neon category colours and a single monospace face; another names exactly that as machine-made.
- One warns against a typeface and uses it in its first preset.
- One demands 7:1 for reading text; another never checks contrast.

None of them is law. What survives the disagreement is the measuring: contrast, sizes, durations, targets, and looking at the render.

## What this opened

Queued in the experiment backlog on December 7:

1. **Graphite and one orange.** The pencil look as a monochrome page whose only colour is the sun.
2. **A field-note stamp.** Place, hour and tide in the margin of the Field notes look, from the clock the site already keeps.
3. **Plain-word labels.** Sentence-case labels in the body face in place of tracked capitals.
4. **His hand.** Lettering from Sirui's own handwriting as the display voice of the drawn looks.
5. **Look contracts.** Each look written as a system and checked against its tokens.
6. **A labelled section rail on wide screens.**

## The site, checked against what was taken

A first pass on December 7, from captures at 1440, 390, 1920 and 2560 px, at noon and evening, in all six looks. Each line says what was seen, not what was assumed.

### What was found

| No. | Seen                                                                                                                                                                   | Rule it breaks                                                 | State on December 7                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | On `publications/` each entry's title is smaller than its authors and venue. Home's list of selected papers has it right.                                              | The thing a visitor came for is the largest thing in its block | Fixed on `main` (`a0a76b2ed`)                                                                                                             |
| 2   | About a hundred font sizes under 12 px, the smallest 9.9 px capitals in a monospace face. Forty-six are in the publications styles and twenty-four in the home styles. | Nothing a visitor must read is under 12 px                     | Fixed on `main`: a 12 px floor                                                                                                            |
| 3   | About sixteen small tracked-capital labels on home, in two different styles.                                                                                           | Labels earn their place; one label style                       | Backlog, "plain-word labels"                                                                                                              |
| 4   | Duh can come to rest over the "Exploring" lines on home. Those lines are spans, so the companion does not see them as text to keep clear.                              | Decoration never covers words                                  | Fixed on `main`: the lines are a list the companion keeps clear of                                                                        |
| 5   | On a wide screen the section rail is a pale pill with seven ticks at about 1.2:1.                                                                                      | A mark that carries meaning is 3:1 or more                     | Fixed on `main`: darker ticks, and the home rail is labelled                                                                              |
| 6   | The third lens card on home is dimmed and looks low in contrast.                                                                                                       | Body text 4.5:1                                                | Fixed on `main` after measuring                                                                                                           |
| 7   | Three `transition: all` declarations and two `transition-property` declarations that are not valid CSS.                                                                | Name what animates                                             | Fixed on `main`                                                                                                                           |
| 8   | Eleven heights set in `100vh`.                                                                                                                                         | A phone's address bar is part of the screen                    | Fixed on `main` (`dvh` after each)                                                                                                        |
| 9   | Two of twelve post titles begin with a capital. The other ten are lowercase, which is his blog voice.                                                                  | His voice, kept consistent                                     | Left for him. It is his writing                                                                                                           |
| 10  | On reading pages a look changed only the paper and the heading face. Buttons, chips and the selected tab stayed the hour's blue in every look.                         | A look is a drawing of the place, not a tint                   | Built: each look's controls take its own ink. Graphite's are inked. Before beside after: [`look-ink-controls.png`](look-ink-controls.png) |
| 11  | On a phone the hero stacks three full-width buttons, the Wall of Rejection puts the first paper about 780 px down, and each publication entry is very tall.            | The first screen answers who and what                          | Open                                                                                                                                      |
| 12  | On the CV the location lines are tiny and the date pills are heavy filled shapes, brighter still in the graphite look by night.                                        | Quiet metadata                                                 | Open                                                                                                                                      |
| 13  | 258 `:hover` rules against four `(hover: hover)` gates. A tap on a phone can leave a hover state stuck.                                                                | Hover is for pointers that hover                               | Open                                                                                                                                      |
| 14  | At 1920 and 2560 px the pages stay centred and readable.                                                                                                               | Vary the width before concluding                               | Nothing to fix except the rail in 5                                                                                                       |

Two things looked like defects and were not. Every capture labelled "light" was the evening palette, because the site follows La Jolla's sun and the captures were taken at night; the hour has to be forced. And Duh seemed to sit on text in stepped-scroll captures; a timed check showed it settles almost clear after a few seconds, which is why 4 is about one block and not the whole page.

### What changed in this pass

- The lessons are in `WEBSITE_DESIGN_HEURISTICS.md` under "Lessons From Ten Agent Design Skills", with three new steps in "Screenshot Critique Ritual" (name one defect in your own render; a cold read that answers with one word first; vary the width, the hour, the look and the state before concluding) and one line in "Motion".
- Each drawn look now inks its own controls (finding 10).
- A page-measuring tool, `bin/lab_audit.cjs` (and `bin/lab_audit_matrix.cjs` for many pages at once), was built from the checkable rules and is on `main`. Its numbers for the fixed pages are not here yet: they have to be taken from a build made after the fixes, and the preview running on the PC that morning was older.
- The fixes for 1, 2, 4, 5, 6, 7 and 8 were reviewed from pictures and are on `main` (`a0a76b2ed`).

### Open

- Done on December 7 against the build of `main` from 7:42 PM (Photoreal; the full sheets are on the PC in `tools/out/audit-20261207/`). The numbers are prompts to look, not a pass mark.

  | Page         | Size | Hour    | Contrast failures | Text under 12 px | Targets under 24 px | Touch targets under 44 px | `transition: all` |
  | ------------ | ---- | ------- | ----------------- | ---------------- | ------------------- | ------------------------- | ----------------- |
  | Home         | 1440 | noon    | 2                 | 2                | 1                   | n/a                       | 0                 |
  | Home         | 1440 | evening | 0                 | 2                | 1                   | n/a                       | 0                 |
  | Home         | 390  | noon    | 3                 | 2                | 1                   | 29                        | 0                 |
  | Home         | 390  | evening | 0                 | 2                | 1                   | 29                        | 0                 |
  | Publications | 1440 | noon    | 10                | 0                | 0                   | n/a                       | 0                 |
  | Publications | 1440 | evening | 0                 | 0                | 0                   | n/a                       | 0                 |
  | Publications | 390  | noon    | 11                | 0                | 0                   | 33                        | 0                 |
  | Publications | 390  | evening | 0                 | 0                | 0                   | 33                        | 0                 |
  | CV           | 1440 | noon    | 1                 | 0                | 0                   | n/a                       | 0                 |
  | CV           | 1440 | evening | 0                 | 0                | 0                   | n/a                       | 0                 |
  | CV           | 390  | noon    | 2                 | 0                | 0                   | 57                        | 0                 |
  | CV           | 390  | evening | 0                 | 0                | 0                   | 57                        | 0                 |

  What they point to. Every contrast failure is by day; the night pages are clean. The worst are in the footer at noon, where dark text sits on the sea: "Back to top" on a phone (2.1 to 1) and the copyright line (2.2 to 2.7 to 1, where 4.5 is needed). Then the year headings on the publications page (2.5 to 1, where 3 is needed), the small caption under the La Jolla miniature (3.8), the credit line in the scholar card and the format chips (4.3). Touch targets under 44 px are many on a phone: 57 on the CV, 33 on publications, 29 on the home page. No page uses `transition: all`. These are todo row A15.

- A cold read of the changed pages by someone who has only the picture and the visitor's question.
- 11, 12 and 13.
- The four bolder ideas in `docs/design-experiment-backlog.md` (December 7 entries): plain-word labels; a labelled section rail; the graphite portrait (the orange in that look was turned down by Sirui the same day; see the backlog entry); a field-note stamp, his hand, and the looks written down.
- Before the next sitewide pass, compare each skill's head with the commit in the table at the top and read what changed.
