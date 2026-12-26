# Sirui Tao · dylantao.github.io

The source of [dylantao.github.io](https://dylantao.github.io/): my research portfolio as a Cognitive Science Ph.D. student at UC San Diego (advised by Steven P. Dow in [ProtoLab](https://protolab.ucsd.edu/)), and a small inhabited 3D home on the La Jolla coast that you can walk through and redraw in seven looks.

[![Deploy](https://github.com/DylanTao/dylantao.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/DylanTao/dylantao.github.io/actions/workflows/deploy.yml)
[![Visual checkpoints](https://github.com/DylanTao/dylantao.github.io/actions/workflows/visual-regression.yml/badge.svg)](https://github.com/DylanTao/dylantao.github.io/actions/workflows/visual-regression.yml)

<p align="center">
  <a href="https://dylantao.github.io/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="readme_preview/home-evening.jpg">
      <img src="readme_preview/home.jpg" alt="The homepage: the research thesis beside a portrait and two research cards, with a switch between the 2D desk and the 3D home" width="100%">
    </picture>
  </a>
</p>

**Start here:** [open the site](https://dylantao.github.io/) and switch the desk to **3D** · [publications](https://dylantao.github.io/publications/) · [crafts](https://dylantao.github.io/projects/) · [how to build your own portfolio website](https://dylantao.github.io/blog/2026/build-your-portfolio-website/)

<details>
<summary>Table of contents</summary>

<!--ts-->

- [Sirui Tao · dylantao.github.io](#sirui-tao--dylantaogithubio)
  - [What's on the site](#whats-on-the-site)
    - [Research](#research)
      - [Publications](#publications)
      - [Crafts and case studies](#crafts-and-case-studies)
      - [Design notebook](#design-notebook)
      - [Field notes](#field-notes)
    - [The coastal home in 3D](#the-coastal-home-in-3d)
      - [Things to try](#things-to-try)
      - [Seven looks](#seven-looks)
      - [How it is made](#how-it-is-made)
      - [While it loads](#while-it-loads)
    - [Smaller things](#smaller-things)
  - [How it's built](#how-its-built)
    - [Stack](#stack)
    - [Repository map](#repository-map)
    - [The 3D pipeline](#the-3d-pipeline)
  - [Working on it](#working-on-it)
    - [Local setup](#local-setup)
    - [Checks](#checks)
    - [Notes for coding agents](#notes-for-coding-agents)
  - [Credits and licenses](#credits-and-licenses)

<!--te-->

</details>

## What's on the site

### Research

I build and study interfaces for creative work with AI. I'm interested in how people recognize a good idea, explain a choice, and change their minds.

#### Publications

[Publications](https://dylantao.github.io/publications/) lists papers and workshop pieces chronologically: [DesignWeaver](https://dylantao.github.io/projects/designweaver/) (CHI 2025, first author), [HotSpot](https://dylantao.github.io/projects/hotspot/) (CVPR 2025), [Physion](https://dylantao.github.io/projects/physion/) (NeurIPS 2021) and Physion++ (CogSci 2023), and a CHI 2026 workshop paper on trace-guided micro-episodes. Next to the list sit a Google Scholar snapshot with filters, a Wall of Rejection for the papers and grants that did not land, and [Paper Constellation](https://dylantao.github.io/projects/paper-constellation/), a second way to browse the same papers by their recurring research threads.

#### Crafts and case studies

[Crafts](https://dylantao.github.io/projects/) holds research case studies and smaller experiments. Open one to see what I made, the question that started it, and what I learned along the way. Cards open in place, so you can read a preview without losing your spot.

<table>
  <tr>
    <td width="50%"><a href="https://dylantao.github.io/publications/"><img src="readme_preview/publications.jpg" alt="Publications page with the Wall of Rejection, a filter box, and the Google Scholar snapshot"></a></td>
    <td width="50%"><a href="https://dylantao.github.io/projects/"><img src="readme_preview/crafts.jpg" alt="Crafts page with research cards for DesignWeaver, HotSpot and What Happened and Why?"></a></td>
  </tr>
  <tr>
    <td><a href="https://dylantao.github.io/projects/designweaver/"><img src="readme_preview/designweaver.jpg" alt="The DesignWeaver case study: its finding, links to the paper, talk, code and slides, and the interface figure"></a></td>
    <td><a href="https://dylantao.github.io/design-lab/"><img src="readme_preview/design-notebook.jpg" alt="The design notebook with selected work and the DesignWeaver figure"></a></td>
  </tr>
</table>

#### Design notebook

The [design notebook](https://dylantao.github.io/design-lab/) collects DesignWeaver, the papers I return to, and notes on building the site itself. The site's own design rules live in [`WEBSITE_DESIGN_HEURISTICS.md`](WEBSITE_DESIGN_HEURISTICS.md).

#### Field notes

The [blog](https://dylantao.github.io/blog/) keeps field notes on research, design and craft. Two places to start: [how to start doing research at UCSD](https://dylantao.github.io/blog/2026/how-to-start-doing-research-at-ucsd/), and [how to build your own portfolio website](https://dylantao.github.io/blog/2026/build-your-portfolio-website/), a short path to a site of your own with a free AI agent and GitHub Pages.

### The coastal home in 3D

Switch the homepage desk from **2D** to **3D** and the portrait opens into an imagined home carved into a sandstone cliff above a La Jolla beach. A stair leads down from the clifftop into the rock. Behind the glass front are the living room, the kitchen, a cave study and a library, with the onsen and the bedroom above them, and a pool terrace, ocean baths and a speakeasy by the sea. Sirui (in one of five character styles) follows a daily rhythm on San Diego time: working in the study, coffee in the kitchen, the gym, a soak in the onsen, sleep. Rabbits, sea lions, a harbor seal, a raccoon, gulls, pelicans, cormorants and sandpipers live on the coast outside.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="readme_preview/coastal-home-dark.jpg">
    <img src="readme_preview/coastal-home.jpg" alt="Six views of the 3D home: the house in its cliff seen from the sea, the whole home with its roofs lifted, the cave study with its desk and bookshelves, the speakeasy bar cut into the sandstone, the ocean bath above the water, and the living room by the fire at night" width="100%">
  </picture>
</p>

#### Things to try

- **Find your way** lists nineteen places on a drawing of the house seen from the sea, from the clifftop entrance down to the speakeasy. **Whole home** lifts the roofs.
- **Full screen, then Walk** (**V**) puts you on foot. **Space** jumps, **C** dives, **E** rides the cliff lift and **L** rolls the bookshelf ladder. **Esc** returns to the site.
- **Drag** to look around, and zoom out to see the house and then the coast.
- **House film** and **Shore by boat** take you on a guided visit.
- **Play a record.** Albums sit beside the research papers: choose one to inspect it, and again to play the record or open the paper.
- **Pick an hour.** The sun, Sirui's routine and the lamps follow San Diego time. Choose Morning, Noon, Afternoon or Evening in the sun panel, and **Now** brings you back.

#### Seven looks

The **Style** slider in the sun panel redraws the whole site in one of seven looks: Photoreal, Cosmic cel, Field notes, Graphite noir, Brushwork, Thermal print and Silkscreen. Each look is a whole world: it sets the paper, the type, the shape of a button, how duh is drawn and how the house is rendered. [`docs/look-worlds.md`](docs/look-worlds.md) holds the contract for each one.

<table>
  <tr>
    <td width="25%" align="center"><img src="readme_preview/look-photoreal.jpg" alt="The kitchen in the Photoreal look, with lit materials and soft shadows"><br><sub>Photoreal</sub></td>
    <td width="25%" align="center"><img src="readme_preview/look-cosmic-cel.jpg" alt="The same kitchen in Cosmic cel, with ink outlines and flat comic colour"><br><sub>Cosmic cel</sub></td>
    <td width="25%" align="center"><img src="readme_preview/look-field-notes.jpg" alt="The same kitchen in Field notes, with ink lines and muted opaque colour"><br><sub>Field notes</sub></td>
    <td width="25%" align="center"><img src="readme_preview/look-graphite-noir.jpg" alt="The same kitchen in Graphite noir, drawn in pencil on white paper"><br><sub>Graphite noir</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="readme_preview/look-brushwork.jpg" alt="The same kitchen in Brushwork, painted with visible strokes"><br><sub>Brushwork</sub></td>
    <td align="center"><img src="readme_preview/look-thermal-print.jpg" alt="The same kitchen in Thermal print, in orange, cream and violet by warmth"><br><sub>Thermal print</sub></td>
    <td align="center"><img src="readme_preview/look-silkscreen.jpg" alt="The same kitchen in Silkscreen, printed in a few flat inks on cream paper"><br><sub>Silkscreen</sub></td>
    <td></td>
  </tr>
</table>

#### How it is made

Every model is original geometry written as Blender Python scripts: the cliff, the house and its furniture, five character rigs and their daily activity animations, the bedding fitted to each sleeping character, the planting, and the wildlife. The browser adds the moving light: a physical sun and sky for La Jolla, baked bounce light, a traced light field, a simulated onsen surface and its steam, layered Pacific waves with swash and foam, hair and skin shading, and the light well's beam, path-traced from the shaft walls each time the sun moves. The [Graphics Lab](https://dylantao.github.io/projects/graphics-lab/) lists each technique with the papers it adapts and newer ones to try. The [scene brief](docs/homepage-desk-scene-brief.md) holds the design contract, and [`artwork/coastal-home/PROVENANCE.md`](artwork/coastal-home/PROVENANCE.md) records how each asset was made.

#### While it loads

The empty scene fills with a pen sketch traced from the house's own geometry. It starts as a few strokes and gains the shelves, the books and the furniture while the models arrive. A line beneath it says what is loading, and then the render takes its place.

<p align="center">
  <img src="readme_preview/loading-sketch.jpg" alt="The loading sketch in four steps: the first pen strokes, the cave study in outline, its shelves filled with books, and the finished render of the study at night" width="100%">
</p>

### Smaller things

- **One panel for the hour.** The site follows the clock through four themes (morning, noon, afternoon, evening). The sun button in the navigation bar opens a panel to pick an hour, pause all motion, change the look and set the volume; the 3D home's sun and routine move with it.
- **[duh & P](https://dylantao.github.io/projects/p/).** duh, a soft black dot with thin arms and legs, lives on the pages: it walks the margins, hangs from the edges of cards, listens when music plays and takes on each look. You can pet it, drag it around, toss it, or hold it to let it sleep. P is a curious little robot with a page of its own.
- **[Light Paths in the Onsen](https://dylantao.github.io/projects/light-paths/)** races path tracing against Metropolis light transport in your browser, on the sunlight the light well bends through the onsen's water, scored against a 24-minute reference.
- **A coffee ensō** on the homepage desk: the ring a mug left, drawn as one brush stroke. New on every visit.
- **A small La Jolla** sits at the foot of every page, and of this one: the hills, the houses and palms above the beach, the pier, and people in the surf. It follows the site theme and the sun over the bay, and at night someone lights a fire on the sand.
- **[Build Rhythm](https://dylantao.github.io/github-activity/)** shows when I build: the accumulated history of recorded commits, then a closer look at one year, read for cadence rather than as a score.
- **Human / AI** in the navigation switches to a plain, source-linked profile written for language models, and **⌘K** opens a command palette.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="readme_preview/home.jpg">
        <img src="readme_preview/home-evening.jpg" alt="The same homepage at the other end of the day">
      </picture>
    </td>
    <td width="50%"><a href="https://dylantao.github.io/github-activity/"><img src="readme_preview/build-rhythm.jpg" alt="Build Rhythm: the cumulative curve of recorded commits from 2017 to 2026"></a></td>
  </tr>
</table>

## How it's built

### Stack

- **[Jekyll](https://jekyllrb.com/) on GitHub Pages**, starting from the [al-folio](https://github.com/alshedivat/al-folio) v1 starter. al-folio's runtime ships as plugin gems (`al_folio_core`, `al_search`, `al_math`, and others); this repository adds the site's own content, layouts, styles, scripts and assets, and tracks every file it overrides from a gem in [`.al-folio-overrides.yml`](.al-folio-overrides.yml).
- **[Three.js](https://threejs.org/) r164** (vendored) for the 3D home and the footer coast, **GSAP** for the scroll-driven pieces, and plain JavaScript modules elsewhere.
- **[Blender](https://www.blender.org/) 4.5 LTS** for every 3D model, driven entirely by Python scripts in [`bin/`](bin/).
- **[Playwright](https://playwright.dev/)** for rendered checks in Chromium and WebKit, plus Python and Node unit tests.

### Repository map

| Path                                                           | What lives there                                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `_pages/`, `_projects/`, `_posts/`, `_bibliography/`, `_data/` | Site content: pages, case studies, blog posts, papers and data                                          |
| `_layouts/`, `_includes/`, `_sass/`                            | Templates and styles (site-owned, plus tracked overrides of plugin files)                               |
| `assets/js/home-scene/`                                        | The 3D home's runtime: controller, lighting, water, steam, characters, walking, loading sketch          |
| `assets/js/companion/`                                         | duh: its body, limbs, travels and what it does with its time                                            |
| `assets/models/home/`                                          | Exported, Draco-compressed models and the scene manifest                                                |
| `bin/`                                                         | Blender build, refresh, bake and export scripts, capture tools and site maintenance                     |
| `artwork/coastal-home/`                                        | Editable Blender sources, provenance and measured reviews                                               |
| `docs/`                                                        | Design briefs, the look contracts, evidence write-ups, the studio log, and the upstream al-folio guides |
| `test/`                                                        | Python and Node unit tests, and the Playwright visual suites in `test/visual/`                          |

### The 3D pipeline

The house is authored by [`bin/build_coastal_home.py`](bin/build_coastal_home.py) and its helper modules, then refined in place by focused `bin/refresh_coastal_*.py` scripts (bedding, decoration, planting, the light well, materials). [`bin/bake_coastal_light.py`](bin/bake_coastal_light.py) bakes Cycles ambient occlusion and bounce light into vertex colours, [`bin/optimize_coastal_exports.py`](bin/optimize_coastal_exports.py) writes compact Draco GLBs, and [`bin/review_coastal_models.py`](bin/review_coastal_models.py) measures contacts on the actual posed meshes before anything ships. Each script's header gives its exact command.

## Working on it

The [todo list](docs/todo.md) shows what is open, in priority order, and who is working on it; the [roadmap](https://dylantao.github.io/roadmap/) page draws the same list. The [design notebook](docs/november-2026-takeover.md) keeps my requests alongside the drawings, listening notes and revisions.

### Local setup

You need Ruby with Bundler, Node.js with npm, and (for the integration scripts) Git Bash or WSL. From the repository root on Windows PowerShell:

```powershell
bundle install
npm.cmd ci
bundle exec jekyll serve
```

Or run the checked-in Docker setup, which serves the site at `http://localhost:8080/`:

```powershell
docker compose up -d
curl.exe -fsS http://127.0.0.1:8080/ | Out-Null
```

### Checks

```powershell
npm.cmd run lint:prettier
npm.cmd run lint:style-contract
python -m unittest discover -s test -p "test_*.py"
bundle exec jekyll build --baseurl /al-folio
npx.cmd playwright install chromium webkit
npm.cmd run test:visual:iterate      # one route, one viewport, while designing
npm.cmd run test:visual:checkpoint   # the routes you name, at four viewports
npm.cmd run test:visual              # the full rendered suite, before release
```

The visual suites cover the public routes and the WebGL scene at four viewports, in light and dark themes, with keyboard focus and reduced motion. [`AGENTS.md`](AGENTS.md) lists the full validated command set and which evidence each kind of change needs.

### Notes for coding agents

Start from [`AGENTS.md`](AGENTS.md) (Claude Code reads it through [`CLAUDE.md`](CLAUDE.md)). It routes work between this repository and the al-folio plugin gems ([`docs/BOUNDARIES.md`](docs/BOUNDARIES.md)) and points to the repo-local skills for design critique, writing voice and the desk scene. I build the site with coding agents: [Vibe-Coding a Research Portfolio](https://dylantao.github.io/projects/website-revamp/) tells how, and the measurements and review notes the agents trade are kept in [`docs/evidence/`](docs/evidence/).

## Credits and licenses

- The site began from **[al-folio](https://github.com/alshedivat/al-folio)** by Maruan Al-Shedivat and its contributors, itself based on [\*folio](https://github.com/bogoli/-folio) by Lia Bogoev, both under the MIT License, which still covers those parts. Sirui's own work here is under the MIT + NO CLAUDE License ([MITNC-1.0](https://github.com/the-shop/mitnc), copy in [`LICENSES/`](LICENSES/MITNC-1.0.txt)); [LICENSE](LICENSE) has both texts. The upstream setup and customization guides remain in [`docs/`](docs/README.md).
- Three.js and its addons (MIT), Google's Draco decoder (Apache-2.0), GSAP, and the [site typefaces](docs/look-worlds.md#typeface-choices-december-26) (SIL OFL) keep their own licenses; their versions and hashes are recorded next to the vendored files.
- The small La Jolla in the footer takes its hills from USGS 3DEP elevation (public domain) and its house positions from map data © OpenStreetMap contributors (ODbL).
- The 3D home, its characters and wildlife are original work for this site; [`artwork/coastal-home/PROVENANCE.md`](artwork/coastal-home/PROVENANCE.md) records how each asset was made and which generated studies guided it.

<p align="center">
  <a href="https://dylantao.github.io/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="readme_preview/footer-coast-evening.jpg">
      <img src="readme_preview/footer-coast.jpg" alt="The small La Jolla from the foot of every page: hills, houses and palms above a beach, a pier, and surfers in the water" width="100%">
    </picture>
  </a>
</p>
