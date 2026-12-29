from __future__ import annotations

import hashlib
import json
import re
import unittest
from datetime import datetime
from pathlib import Path

import yaml


REPO_ROOT = Path(__file__).resolve().parents[1]
PROJECTS_PAGE = REPO_ROOT / "_pages" / "projects.md"
PROJECTS_DIR = REPO_ROOT / "_projects"
GUIDES_DIR = REPO_ROOT / "assets" / "downloads" / "site-experiments"
PROJECT_CARD_DATA = REPO_ROOT / "_data" / "project_cards.yml"
PROJECT_CARD_INCLUDE = REPO_ROOT / "_includes" / "projects.liquid"
PROJECT_CARD_ICON_INCLUDE = REPO_ROOT / "_includes" / "project_card_icon.liquid"
SPOODER_DATA = REPO_ROOT / "_data" / "spooder_man.yml"
STORY_COMPONENTS = REPO_ROOT / "_sass" / "_components.scss"
STORY_LAYOUT = REPO_ROOT / "_sass" / "_layout.scss"
RESEARCH_SKILLS_POST = REPO_ROOT / "_posts" / "2026-04-27-research-skills-starter-pack.md"

EXPECTED_CHRONOLOGY = [
    ("house-in-the-cliff", "The House in the Cliff", "2026-10-26T00:00:00-07:00"),
    ("graphics-performance", "Making the 3D home fast", "2026-10-19T13:00:00-07:00"),
    ("graphics-lab", "Graphics Lab", "2026-10-18T00:30:00-07:00"),
    ("light-paths", "Light Paths in the Onsen", "2026-10-14T21:00:00-07:00"),
    ("openai-build-week", "Scaffolding for Taste — OpenAI Build Week", "2026-07-18T18:46:02-07:00"),
    ("paper-constellation", "Paper Constellation", "2026-07-15T16:51:26-07:00"),
    ("build-rhythm", "Build Rhythm", "2026-07-11T14:46:58-07:00"),
    ("homepage-desk-scene", "The Desk That Learned Depth", "2026-06-17T20:55:49-07:00"),
    ("hci-spooder-man", "HCI Spooder-Man", "2026-05-30T19:29:43-07:00"),
    ("scholar-lens", "Scholar Lens", "2026-05-30T15:19:54-07:00"),
    ("wall-of-rejection", "Wall of Rejection", "2026-05-29T15:24:23-07:00"),
    ("ikea-project-cards", "The IKEA Card Experiment", "2026-05-27T19:20:51-07:00"),
    ("website-revamp", "Vibe-Coding a Research Portfolio", "2026-05-23T18:37:36-07:00"),
    ("dogtor-portal", "Dogtor's Hidden Portal", "2026-05-13T19:41:53-07:00"),
]

REPRODUCTION_GUIDES = [
    "graphics-performance-reproduction.md",
    "graphics-lab-reproduction.md",
    "light-paths-reproduction.md",
    "paper-constellation-reproduction.md",
    "build-rhythm-reproduction.md",
    "homepage-desk-scene-reproduction.md",
    "dogtor-portal-reproduction.md",
    "scholar-lens-reproduction.md",
    "wall-of-rejection-reproduction.md",
    "ikea-project-cards-reproduction.md",
    "not-a-good-driver-reproduction.md",
]

FUN_PROJECT_SLUGS = (
    "house-in-the-cliff",
    "graphics-performance",
    "graphics-lab",
    "light-paths",
    "openai-build-week",
    "paper-constellation",
    "build-rhythm",
    "homepage-desk-scene",
    "hci-spooder-man",
    "scholar-lens",
    "wall-of-rejection",
    "ikea-project-cards",
    "website-revamp",
    "dogtor-portal",
    "not-a-good-driver",
)

EDITORIAL_STORY_SLUGS = {"build-rhythm", "website-revamp"}


def frontmatter(path: Path) -> dict[str, str]:
    source = path.read_text(encoding="utf-8")
    match = re.match(r"\A---\s*\n(.*?)\n---", source, flags=re.DOTALL)
    if not match:
        raise AssertionError(f"{path} has no frontmatter")
    values: dict[str, str] = {}
    for line in match.group(1).splitlines():
        if ":" not in line or line.startswith((" ", "\t")):
            continue
        key, value = line.split(":", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


class SiteExperimentsTests(unittest.TestCase):
    def test_research_skills_reading_bridge_reaches_the_writing_section(self) -> None:
        source = RESEARCH_SKILLS_POST.read_text(encoding="utf-8")
        self.assertIn("## 3. Learn to write research clearly", source)
        self.assertIn("[section 3](#3-learn-to-write-research-clearly)", source)

    def test_site_experiments_have_truthful_chronological_metadata(self) -> None:
        records = []
        for slug, expected_title, expected_debut in EXPECTED_CHRONOLOGY:
            values = frontmatter(PROJECTS_DIR / f"{slug}.md")
            self.assertEqual(values.get("title"), expected_title)
            self.assertEqual(values.get("category"), "fun")
            self.assertEqual(values.get("site_experiment"), "true")
            teaser = values.get("img")
            self.assertTrue(teaser, f"{slug} is missing a project-card teaser")
            self.assertTrue((REPO_ROOT / teaser).is_file(), f"{slug} teaser does not exist: {teaser}")
            self.assertEqual(values.get("debut_date"), expected_debut)
            debut = datetime.fromisoformat(expected_debut)
            records.append((debut, expected_title))

        actual = [title for _, title in sorted(records, reverse=True)]
        self.assertEqual(actual, [title for _, title, _ in EXPECTED_CHRONOLOGY])

    def test_projects_index_groups_experiments_once_and_sorts_by_debut(self) -> None:
        source = PROJECTS_PAGE.read_text(encoding="utf-8")
        introduction = (
            "My homepage began as a paper desk. Open the website redesign to follow it into the house, "
            "the graphics experiments and the things you can play with."
        )
        self.assertEqual(source.count(introduction), 1)
        self.assertNotIn("/projects/house-in-the-cliff/portfolio/", source)
        card = (REPO_ROOT / "_includes" / "projects.liquid").read_text(encoding="utf-8")
        self.assertIn("if project_file_slug == 'house-in-the-cliff'", card)
        self.assertEqual(card.count("/projects/house-in-the-cliff/portfolio/"), 1)
        self.assertIn('where: "site_experiment", true | sort: "debut_date" | reverse', source)
        self.assertIn("data-site-experiment-grid", source)
        self.assertIn("Other playful builds", source)
        self.assertEqual(source.count("{% include projects.liquid heading_level=4"), 2)

        # Headings follow the nesting (2026-10-18): h4 at the top of the experiments, one level deeper per deck.
        card_include = (REPO_ROOT / "_includes" / "projects.liquid").read_text(encoding="utf-8")
        self.assertIn("{% assign card_heading_level = include.heading_level | default: 3 %}", card_include)
        self.assertIn(
            '<h{{ card_heading_level }} class="card-title" data-entry-title>{{ project.title }}</h{{ card_heading_level }}>',
            card_include,
        )
        self.assertIn("{% assign project_child_level = include.heading_level | default: 3 | plus: 1 %}", card_include)

    def test_fun_project_cards_have_evidence_bound_origins_and_one_icon_family(self) -> None:
        project_cards = yaml.safe_load(PROJECT_CARD_DATA.read_text(encoding="utf-8"))
        expected_icons = {
            "house-in-the-cliff": "house",
            "graphics-performance": "gauge",
            "graphics-lab": "lab",
            "light-paths": "light",
            "openai-build-week": "archive",
            "paper-constellation": "constellation",
            "build-rhythm": "pulse",
            "homepage-desk-scene": "desk",
            "hci-spooder-man": "spooder",
            "scholar-lens": "citation",
            "wall-of-rejection": "receipt",
            "ikea-project-cards": "expand",
            "website-revamp": "archive",
            "dogtor-portal": "paw",
            "not-a-good-driver": "wheel",
        }

        for slug, icon in expected_icons.items():
            with self.subTest(slug=slug):
                card = project_cards[slug]
                self.assertGreater(len(card["origin_line"]), 30)
                self.assertEqual(card["icon"], icon)
                self.assertGreater(len(card["teaser_alt"]), 40)

        evolved_projects = set(expected_icons) - {"not-a-good-driver"}
        for slug in evolved_projects:
            with self.subTest(evolution=slug):
                self.assertGreater(len(project_cards[slug]["evolution_line"]), 30)
        self.assertNotIn("evolution_line", project_cards["not-a-good-driver"])

        card_include = PROJECT_CARD_INCLUDE.read_text(encoding="utf-8")
        self.assertIn("project_card_icon.liquid icon=project_card_data.icon", card_include)
        self.assertIn('class="project-card-story" data-project-card-story', card_include)
        self.assertIn('class="project-card-story-label">Why it began</p>', card_include)
        self.assertIn('{% if project_card_data.evolution_line %}', card_include)
        self.assertIn('class="project-card-story-label">What changed</p>', card_include)
        self.assertIn('class="project-card-takeaways project-card-outcome"', card_include)
        self.assertIn('class="project-card-takeaways-label">Intended outcome</p>', card_include)
        self.assertIn("project_card_data.takeaways.first", card_include)
        self.assertIn("project_card_data.teaser_alt | default: project.title", card_include)
        self.assertIn("alt=project_teaser_alt", card_include)

        icon_include = PROJECT_CARD_ICON_INCLUDE.read_text(encoding="utf-8")
        self.assertIn('viewBox="0 0 24 24"', icon_include)
        self.assertIn('stroke="currentColor"', icon_include)
        self.assertIn('aria-hidden="true"', icon_include)
        self.assertIn('focusable="false"', icon_include)
        for icon in expected_icons.values():
            with self.subTest(icon=icon):
                self.assertEqual(icon_include.count(f"{{% when '{icon}' %}}"), 1)

    def test_site_experiments_nest_under_the_website_revamp(self) -> None:
        # Sirui asked for a hierarchy instead of a project card per graphics experiment (2026-10-16), then for the
        # whole index to read hierarchically (2026-10-18): the website revamp holds the 3D home and the other site
        # experiments, the 3D home holds the Graphics Lab, and the lab holds its experiments (its technical record).
        # A project with a `parent` keeps its own page and route; the index shows it inside its parent's deck.
        children = {}
        for path in sorted(PROJECTS_DIR.glob("*.md")):
            parent = frontmatter(path).get("parent")
            if parent:
                children[path.stem] = parent
        revamp_children = {
            "homepage-desk-scene",
            "pip",
            "ikea-project-cards",
            "build-rhythm",
            "scholar-lens",
            "paper-constellation",
            "wall-of-rejection",
            "hci-spooder-man",
            "la-jolla",
            "dogtor-portal",
            "openai-build-week",
        }
        expected = {slug: "website-revamp" for slug in revamp_children}
        # The 3D home's build diary keeps a deeper page per stream of work (2026-10-24): the house first.
        expected.update(
            {
                "graphics-lab": "homepage-desk-scene",
                "house-in-the-cliff": "homepage-desk-scene",
                "light-paths": "graphics-lab",
                "graphics-performance": "graphics-lab",
            }
        )
        self.assertEqual(children, expected)

        site_experiments = {path.stem for path in PROJECTS_DIR.glob("*.md") if frontmatter(path).get("site_experiment") == "true"}
        self.assertEqual(site_experiments - set(children), {"website-revamp"}, "the revamp is the one top-level site experiment")
        for path in PROJECTS_DIR.glob("*.md"):
            if frontmatter(path).get("category") == "research":
                with self.subTest(research=path.stem):
                    self.assertNotIn("parent", frontmatter(path), "research stays its own top-level group")

        # The Graphics Lab's deck lists its technical record, which links each experiment's page back to the lab. The
        # performance write-up hangs off its system (kept off the lab's rows), so the lab's page and deck show it as one row.
        self.assertEqual(frontmatter(PROJECTS_DIR / "graphics-lab.md").get("deck_children"), "record")
        record = yaml.safe_load((REPO_ROOT / "_data" / "design_records" / "graphics-lab.yml").read_text(encoding="utf-8"))
        pages = {technique["page"]["url"] for system in record["systems"] for technique in system["techniques"] if technique.get("page")}
        pages |= {system["page"]["url"] for system in record["systems"] if system.get("page")}
        for slug, parent in children.items():
            if parent == "graphics-lab":
                with self.subTest(lab_child=slug):
                    self.assertIn(f"/projects/{slug}/", pages, "the parent's record lists the child's page")
                    self.assertIn("{{ '/projects/graphics-lab/' | relative_url }}", (PROJECTS_DIR / f"{slug}.md").read_text(encoding="utf-8"))
        performance = next(system for system in record["systems"] if system["id"] == "performance")
        self.assertIs(performance.get("index"), False, "the performance techniques stay off the lab's rows")
        self.assertEqual(performance["page"]["url"], "/projects/graphics-performance/")
        lab_include = (REPO_ROOT / "_includes" / "graphics_lab.liquid").read_text(encoding="utf-8")
        self.assertEqual(lab_include.count("system.index == false and system.page == null"), 2, "the page and the deck both show a system's write-up")
        self.assertIn("{{ '/projects/graphics-performance/' | relative_url }}", (PROJECTS_DIR / "graphics-lab.md").read_text(encoding="utf-8"))

        # A deck's face names what it holds, each name a link (2026-10-19), and the lone top deck opens by default on
        # wide screens only; a shared #deck/<slug> still wins.
        card_include_source = PROJECT_CARD_INCLUDE.read_text(encoding="utf-8")
        self.assertIn("data-project-deck-inside", card_include_source)
        self.assertIn("{% for inside_item in project_deck_inside limit: 6 %}", card_include_source)
        self.assertIn("inside_card.chip | default: inside_item.title", card_include_source)
        index_source = PROJECTS_PAGE.read_text(encoding="utf-8")
        self.assertIn('data-project-deck-default="{{ site_experiments.first.slug }}"', index_source)
        self.assertIn('data-project-deck-default-media="(min-width: 992px)"', index_source)
        project_cards = yaml.safe_load(PROJECT_CARD_DATA.read_text(encoding="utf-8"))
        self.assertEqual(project_cards["homepage-desk-scene"]["chip"], "The 3D home")
        self.assertEqual(project_cards["graphics-performance"]["chip"], "Performance")

        index = PROJECTS_PAGE.read_text(encoding="utf-8")
        self.assertEqual(index.count('where_exp: "project", "project.parent == nil"'), 2, "both index branches leave children out")
        self.assertIn("data-project-deck-stage", index)
        self.assertIn("data-project-deck-trail", index)
        card_include = PROJECT_CARD_INCLUDE.read_text(encoding="utf-8")
        self.assertIn("{% assign project_deck_kids = site.projects | where: 'parent', project_file_slug | sort: 'debut_date' | reverse %}", card_include)
        self.assertIn('{% include graphics_lab.liquid part="deck" heading_level=card_heading_level %}', card_include)
        self.assertIn('hidden="until-found"', card_include)
        self.assertIn("data-project-deck-trigger", card_include)

        # Child pages: a trail of where they sit, "Part of" their parent, and siblings in debut order.
        layout = (REPO_ROOT / "_layouts" / "page.liquid").read_text(encoding="utf-8")
        self.assertIn("where_exp: 'item', 'item.slug == page.parent'", layout)
        self.assertIn("Part of", layout)
        self.assertIn("{% include project_trail.liquid %}", layout)
        self.assertIn("{% include project_children.liquid %}", layout)
        trail = (REPO_ROOT / "_includes" / "project_trail.liquid").read_text(encoding="utf-8")
        self.assertIn("#deck/{{ page.parent }}", trail)
        self.assertIn('aria-current="page"', trail)
        self.assertIn("{% include graphics_lab.liquid part=\"experiments\" %}", (PROJECTS_DIR / "graphics-lab.md").read_text(encoding="utf-8"))

    def test_fun_project_stories_lead_with_plain_what_and_why(self) -> None:
        project_cards = yaml.safe_load(PROJECT_CARD_DATA.read_text(encoding="utf-8"))

        for slug in FUN_PROJECT_SLUGS:
            with self.subTest(slug=slug):
                source = (PROJECTS_DIR / f"{slug}.md").read_text(encoding="utf-8")
                values = frontmatter(PROJECTS_DIR / f"{slug}.md")
                description = values.get("description", "")

                self.assertGreaterEqual(len(description), 45)
                self.assertLessEqual(len(description), 220)
                self.assertIn('class="project-case-lede"', source)
                summary = re.search(r'class="((?:[^"]*\s)?project-case-summary(?:\s[^"]*)?)"', source)
                if slug in EDITORIAL_STORY_SLUGS:
                    self.assertIsNone(summary)
                    self.assertIn('class="project-design-question"', source)
                    self.assertIn("sirui-editorial-story", source)
                    self.assertLess(source.index('class="project-case-lede"'), source.index('class="project-design-question"'))
                else:
                    self.assertIsNotNone(summary)
                    self.assertLess(source.index('class="project-case-lede"'), summary.start())
                    if slug == "house-in-the-cliff":
                        self.assertIn("reading-text", summary.group(1).split())
                    self.assertIn("<span>Why</span>", source)
                    self.assertIn("<span>What</span>", source)
                self.assertIn('class="project-case-actions"', source)
                self.assertNotRegex(
                    source,
                    r'<p class="project-case-kicker">\s*(?:Spark|Turn|Now)\s*</p>',
                )

                card = project_cards[slug]
                self.assertEqual(len(card.get("takeaways", [])), 2)
                for takeaway in card["takeaways"]:
                    self.assertGreaterEqual(len(takeaway), 20)
                    self.assertLessEqual(len(takeaway), 140)

        self.assertIn(
            "An earlier version put GitHub activity and source-linked token history in one workbench",
            (PROJECTS_DIR / "build-rhythm.md").read_text(encoding="utf-8"),
        )
        self.assertIn(
            "Each public rejection has one source event and one receipt",
            (PROJECTS_DIR / "wall-of-rejection.md").read_text(encoding="utf-8"),
        )
        self.assertEqual(
            project_cards["hci-spooder-man"]["teaser_alt"],
            "HCI Spooder-Man remix artwork from the project's downloadable character, scene, and title-card set",
        )
        expected_outcomes = {
            "openai-build-week": "Students can inspect which changes survived review",
            "paper-constellation": "Readers can follow one research question across papers",
            "build-rhythm": "Readers can see when work clustered",
            "homepage-desk-scene": "Visitors can skim the research in 2D",
            "scholar-lens": "Readers can follow one paper from bibliography entry to citation history",
            "wall-of-rejection": "Visitors can see the rejected attempts around accepted work",
            "ikea-project-cards": "Visitors can sample a project and return to the same place",
        }
        for slug, expected_outcome in expected_outcomes.items():
            with self.subTest(outcome=slug):
                self.assertIn(expected_outcome, project_cards[slug]["takeaways"][0])

        spooder_data = yaml.safe_load(SPOODER_DATA.read_text(encoding="utf-8"))
        gallery_captions = " ".join(item["caption"] for item in spooder_data["assets"])
        for filler in ("Group-shot remix energy", "Deadline energy", "Before the next reply"):
            with self.subTest(filler=filler):
                self.assertNotIn(filler, gallery_captions)
        self.assertIn("use this frame", gallery_captions)

    def test_scholar_lens_traces_one_paper_without_merging_citation_clocks(self) -> None:
        source = (PROJECTS_DIR / "scholar-lens.md").read_text(encoding="utf-8")
        trace = (REPO_ROOT / "_includes" / "scholar_story_trace.liquid").read_text(encoding="utf-8")
        project_cards = yaml.safe_load(PROJECT_CARD_DATA.read_text(encoding="utf-8"))
        self.assertEqual(source.count('class="project-story-beat"'), 3)
        self.assertIn("{% include scholar_story_trace.liquid %}", source)
        self.assertEqual(trace.count('class="scholar-story-trace-step"'), 3)
        for phrase in (
            "{% assign scholar_lens_data = site.data.publication_lens %}",
            "{% assign scholar_designweaver = scholar_lens_data.papers.tao2024designweaver %}",
            "Follow DesignWeaver through the lens",
            "scholar_lens_data.metadata.totals_last_synced",
            "scholar_lens_data.metadata.total_citations",
            "Navigation context, not an impact score",
            "they are not ratings of paper quality or author contribution",
            "uses only public citation data",
            "Technical provenance and exact ledger",
            'data-evidence-kind="responsive-runtime-crop"',
            'data-evidence-source-commit="497b222662fa198ad5e6a43d2727cdb06ec3babf"',
            'data-evidence-desktop-source-viewport="1440x1000"',
            'data-evidence-mobile-source-viewport="390x1000"',
            'data-evidence-theme="light"',
            'data-evidence-theme-mode="noon"',
            'data-evidence-interaction="keyboard-focus-on-designweaver-title-link"',
            'data-evidence-desktop-state="linked-row-citation-chip-and-annual-bars"',
            'data-evidence-mobile-state="focused-bibliography-row"',
            'data-evidence-browser="Chromium 145.0.7632.6"',
            "does not pretend the desktop-only chart is present",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)
        for phrase in (
            "Current data anatomy",
            "One key, three cues",
            "Bibliography row",
            "Lifetime citation chip",
            "Annual bars",
            'data-bibliography-key="tao2024designweaver"',
            'data-lifetime-sync="{{ scholar_story_lens.metadata.totals_last_synced }}"',
            'data-lifetime-citations="{{ scholar_story_designweaver.citation_total }}"',
            'data-all-paper-citations="{{ scholar_story_lens.metadata.total_citations }}"',
            'data-annual-snapshot="{{ scholar_story_lens.metadata.yearly_snapshot_as_of }}"',
            "{{ scholar_story_designweaver.citation_total }}",
            "The bars retain the separately dated",
            "They are not reconstructed to equal the later lifetime chip",
        ):
            with self.subTest(trace_phrase=phrase):
                self.assertIn(phrase, trace)
        self.assertNotIn("<strong>38 citations</strong>", source)
        self.assertNotIn("<strong>38</strong>", trace)
        self.assertNotIn("records 38 citations; all five listed papers total 227", source)

        evidence = {
            "assets/img/project_pics/scholar-lens/scholar-lens-designweaver-497b22266-1440-light.png": (
                (1440, 900),
                "064d8496d66fb0b7b362d99cc80c60fe57b2f7c750fc1ba064eac4ea8519ed73",
            ),
            "assets/img/project_pics/scholar-lens/scholar-lens-designweaver-497b22266-390-light.png": (
                (360, 270),
                "6cd988e461b996886e7a90cad758abc1ebb378ddcaec6d7192bdcec7505c59ae",
            ),
        }
        for relative_path, (dimensions, expected_hash) in evidence.items():
            with self.subTest(relative_path=relative_path):
                payload = (REPO_ROOT / relative_path).read_bytes()
                self.assertEqual(payload[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual((int.from_bytes(payload[16:20], "big"), int.from_bytes(payload[20:24], "big")), dimensions)
                self.assertEqual(hashlib.sha256(payload).hexdigest(), expected_hash)

        scholar_card = project_cards["scholar-lens"]
        self.assertEqual(
            scholar_card["mobile_teaser"],
            "/assets/img/project_pics/scholar-lens/scholar-lens-designweaver-497b22266-390-light.png",
        )
        self.assertEqual(
            scholar_card["teaser_alt"],
            "DesignWeaver highlighted in Scholar Lens's responsive publication and citation view",
        )
        self.assertNotIn("site-experiments/scholar-lens.png", source)

    def test_wall_of_rejection_keeps_events_receipts_and_combo_math_distinct(self) -> None:
        source = (PROJECTS_DIR / "wall-of-rejection.md").read_text(encoding="utf-8")
        asset = (
            REPO_ROOT
            / "assets"
            / "img"
            / "project_pics"
            / "wall-of-rejection"
            / "wall-of-rejection-dd801b99ca-700-noon-highlights-chi-open.png"
        )
        payload = asset.read_bytes()
        self.assertEqual(payload[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual((int.from_bytes(payload[16:20], "big"), int.from_bytes(payload[20:24], "big")), (670, 502))
        self.assertEqual(hashlib.sha256(payload).hexdigest(), "44605d2f71e9a771c390eef6986d35952dd8c11df933a3c4ccc6747b859941e0")
        self.assertEqual(source.count('class="project-story-beat"'), 3)
        self.assertEqual(source.count('class="project-storyboard-step"'), 4)
        self.assertEqual(source.count("wall-of-rejection-steam-reference.png"), 1)
        for phrase in (
            "From meme to receipt wall",
            "origin-source-image",
            "wall-of-rejection-dd801b99ca-700-noon-highlights-chi-open.png",
            'data-evidence-source-commit="dd801b99ca48ba75991a5fb296919f7f7eb0dbc0"',
            'data-evidence-source-viewport="700x1000"',
            'data-evidence-device-pixel-ratio="1"',
            'data-evidence-browser="Chromium 145.0.7632.6"',
            'data-evidence-theme-mode="noon"',
            'data-evidence-state="highlights-chi-rejection-pinned-receipt-open"',
            "four source-event badges, one zero-XP combo badge",
            "Event",
            "Badge",
            "Receipt",
            "Non-additive combo",
            "38 XP from four events",
            "contributes <strong>0 XP</strong>",
            "same rejection event never earns points twice",
            "profile statistics are fictional joke copy",
            "A selected public record",
            "four allowlisted rejection events",
            "Accepted work remains in the bibliography",
            "/projects/hci-spooder-man/",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)
        self.assertNotIn('data-evidence-source-commit="not-recorded"', source)
        self.assertNotIn('data-evidence-source-viewport="not-recorded"', source)
        self.assertNotIn('data-evidence-browser="not-recorded"', source)

    def test_ikea_story_uses_current_anatomy_when_exact_history_cannot_build(self) -> None:
        source = (PROJECTS_DIR / "ikea-project-cards.md").read_text(encoding="utf-8")
        self.assertEqual(source.count('class="project-story-beat"'), 3)
        self.assertEqual(source.count('class="project-storyboard-step"'), 0)
        self.assertEqual(source.count('class="ikea-state-frame"'), 3)
        for phrase in (
            "Collapsed",
            "Moving",
            "Open",
            "The first in-place transition",
            "More signals, then less motion",
            "One cancelable clock",
            "One spring, in its own row",
            "Current anatomy, exact source history",
            'data-evidence-kind="annotated-current-state-anatomy"',
            'data-runtime-contract="2026-10-17-spring"',
            "remains readable with reduced motion",
            "did not finish a build within a bounded four-minute run",
            'data-capture-viewport="not-retained"',
            "Full technical revision record",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)

    def test_dogtor_story_explains_recovery_without_publishing_the_destination(self) -> None:
        source = (PROJECTS_DIR / "dogtor-portal.md").read_text(encoding="utf-8")
        self.assertEqual(source.count('class="project-storyboard-step"'), 4)
        self.assertEqual(source.count('class="dogtor-story-icon"'), 4)
        for phrase in (
            "Notice the clue",
            "Choose a fruit",
            "Recover cleanly",
            "Ask before precision",
            "Public boundary",
            "Where the public story stops",
            "Destination, access details, private writing, visitor records, and precise location remain outside the page",
            'data-artifact-type="public-clue-art"',
            'data-artifact-sha256="11b59deb8de4fa08fe8b0485d6703813adeeef032c13f25ab741cbee55e11741"',
            "Exact source-commit links stay out of this public case study",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)
        for private_fragment in (
            "siruiSecretFruitPass",
            "sirui-research-thoughts",
            "sirui-private-message",
            "blog-secret.js",
            "517914d12",
            "f692637b0",
            "643493599",
            "6bf1bdea0",
        ):
            with self.subTest(private_fragment=private_fragment):
                self.assertNotIn(private_fragment, source)

    def test_website_revamp_separates_archive_checkpoint_and_live_children(self) -> None:
        source = (PROJECTS_DIR / "website-revamp.md").read_text(encoding="utf-8")
        self.assertEqual(len(re.findall(r'class="[^"]*\bproject-story-beat\b[^"]*"', source)), 3)
        self.assertIn("Archive, redesign, ongoing experiments", source)
        self.assertIn('data-archive-wayback-timestamp="20260209013429"', source)
        self.assertIn('data-archive-site-commit="not-preserved"', source)
        self.assertIn('data-june-artifact-status="historical-checkpoint-not-current"', source)
        self.assertIn('data-website-child-experiments', source)
        for route in (
            "/projects/homepage-desk-scene/",
            "/projects/build-rhythm/",
            "/projects/paper-constellation/",
            "/projects/scholar-lens/",
            "/projects/ikea-project-cards/",
            "/projects/wall-of-rejection/",
            "/projects/hci-spooder-man/",
            "/projects/dogtor-portal/",
        ):
            with self.subTest(route=route):
                self.assertEqual(source.count(route), 1)
        self.assertIn('data-compare', source)
        self.assertIn('connect-before.webp', source)
        self.assertIn('connect-after.webp', source)
        capture = json.loads((REPO_ROOT / 'assets/img/website-revamp/connect-capture.json').read_text())
        self.assertEqual(capture['viewport'], {'width': 1440, 'height': 650})
        self.assertIn("hachettebookgroup.com/titles/donald-a-schon/the-reflective-practitioner", source)

    def test_paper_constellation_and_scholar_lens_link_the_shared_record_both_ways(self) -> None:
        constellation = (PROJECTS_DIR / "paper-constellation.md").read_text(encoding="utf-8")
        scholar = (PROJECTS_DIR / "scholar-lens.md").read_text(encoding="utf-8")
        self.assertEqual(constellation.count("/projects/scholar-lens/"), 1)
        self.assertEqual(scholar.count("/projects/paper-constellation/"), 1)

    def test_spooder_story_marks_remix_art_and_keeps_wall_one_link_away(self) -> None:
        source = (PROJECTS_DIR / "hci-spooder-man.md").read_text(encoding="utf-8")
        script = (REPO_ROOT / "assets" / "js" / "spooder-project.js").read_text(
            encoding="utf-8"
        )
        styles = STORY_COMPONENTS.read_text(encoding="utf-8")
        self.assertEqual(source.count('class="project-story-beat"'), 3)
        self.assertIn('data-spooder-artwork-boundary="remix-material-not-history"', source)
        self.assertIn("Remix frames with a documented origin", source)
        self.assertIn("These images are remix materials, not a version history", source)
        self.assertIn("Remix provenance and technical record", source)
        self.assertIn("Playful HCI Spooder-Man remix artwork from a set of city scenes, character lineups, and title cards", source)
        self.assertGreaterEqual(source.count("/projects/wall-of-rejection/"), 2)
        for commit in ("95acdb781", "5b6ae82ea", "c91889bd5"):
            with self.subTest(commit=commit):
                self.assertIn(commit, source)
        self.assertIn("const priorFocus = document.activeElement;", script)
        self.assertIn("priorFocus.focus({ preventScroll: true });", script)
        self.assertIn("body:has(.hci-spooder-hero) #back-to-top", styles)
        self.assertIn("min-width: 2.75rem;", styles)
        self.assertIn("min-height: 2.75rem;", styles)

    def test_driver_story_has_three_roles_and_no_fabricated_evolution(self) -> None:
        source = (PROJECTS_DIR / "not-a-good-driver.md").read_text(encoding="utf-8")
        self.assertEqual(source.count('class="project-storyboard-step"'), 3)
        for phrase in (
            "<h3>Driver</h3>",
            "<h3>Passenger</h3>",
            "<h3>Spectator</h3>",
            'data-driver-teaser-kind="illustrative-concept-art"',
            'data-driver-runtime-capture="not-preserved"',
            'data-driver-historical-comparison="not-supported"',
            'data-evidence-kind="conceptual-role-and-sightline-anatomy"',
            "About the illustrations",
            "The teaser and the sketch are illustrations",
            "They show how I designed each view.",
            "Design the view around the roles",
            "not-a-good-driver-reproduction.md",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)
        self.assertNotIn("## What changed", source)

    def test_paper_constellation_case_hero_uses_the_mobile_trail_on_phones(self) -> None:
        source = (PROJECTS_DIR / "paper-constellation.md").read_text(encoding="utf-8")
        self.assertIn('class="project-case-media site-experiment-evidence-figure paper-constellation-case-hero-media"', source)
        self.assertIn('media="(max-width: 520px)"', source)
        self.assertEqual(source.count("paper-constellation-mobile-trail-390-light-2026-12-29.png"), 2)
        self.assertIn("Follow a thread across the map, or read down the timeline on a phone.", source)

    def test_reproduction_guides_and_case_study_routes_exist(self) -> None:
        for filename in REPRODUCTION_GUIDES:
            with self.subTest(filename=filename):
                guide = GUIDES_DIR / filename
                self.assertTrue(guide.is_file(), f"missing {guide}")
                self.assertGreater(len(guide.read_text(encoding="utf-8")), 500)

    def test_study_chart_and_download_match_the_five_startup_pairs(self) -> None:
        trial = REPO_ROOT / "artwork/concepts/coastal-home/2026-12-26-compiler/README.md"
        page = (PROJECTS_DIR / "graphics-performance.md").read_text(encoding="utf-8")
        guide = (GUIDES_DIR / "graphics-performance-reproduction.md").read_text(encoding="utf-8")
        chart = page.split('id="startup-title"', 1)[1].split("</figure>", 1)[0]

        def rows(text):
            for line in text.splitlines():
                if line.startswith(("| Study,", "| Bath,")):
                    yield [item.strip() for item in line.strip("|").split("|")]

        visits = list(rows(trial.read_text(encoding="utf-8")))
        self.assertEqual(len(visits), 5)
        for original, published in zip(visits, rows(guide), strict=True):
            name, elapsed, longest, submissions = original
            before, after = [int(v.replace(".", "")) for v in elapsed[:-2].split(" → ")]
            self.assertEqual(published, [name, submissions, elapsed, f"{before - after} ms", longest])
        _, elapsed, _, submissions = visits[0]
        expected = submissions.split(" → ") + [v + " s" for v in elapsed[:-2].split(" → ")]
        self.assertEqual(re.findall(r'class="performance-chart-value">([^<]+)', chart), expected)
        values = [int(re.sub(r"\D", "", v)) for v in expected]
        self.assertEqual([int(v) for v in re.findall(r"--high: (\d+)", chart)], values)
        self.assertEqual([int(v) for v in re.findall(r"--chart-max: (\d+)", chart)], values[::2])
        for initial, final in zip(values[::2], values[1::2]):
            self.assertIn(f"{100 * (1 - final / initial):.1f}%", chart)

    def test_build_rhythm_credit_preserves_inspiration_without_employer_context(
        self,
    ) -> None:
        source = (PROJECTS_DIR / "build-rhythm.md").read_text(encoding="utf-8")
        for phrase in (
            "John Thompson",
            "balancing performance, interactivity, and effort across SVG, Canvas, and WebGL",
            "Google News Lab",
            "Truth & Beauty",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)
        self.assertNotIn("Autodesk", source)
        self.assertNotIn("internship", source.lower())

    def test_build_rhythm_uses_a_plain_language_story_before_the_technical_record(self) -> None:
        source = (PROJECTS_DIR / "build-rhythm.md").read_text(encoding="utf-8")
        self.assertNotIn("What the page protects", source)
        self.assertEqual(source.count('class="project-story-beat"'), 3)
        self.assertNotIn('class="project-case-summary"', source)
        self.assertEqual(source.count('class="project-design-question"'), 1)
        self.assertEqual(source.count('class="build-rhythm-limit"'), 2)
        self.assertLess(source.index("The shape is useful; the score would be fiction."), source.index("## Two questions, one clock"))
        self.assertLess(source.index("## Two questions, one clock"), source.index("Receipts: how the clocks came and went"))
        for phrase in (
            "Two questions, one clock",
            "When did the code work bunch up?",
            "Reported commits mark active calendar labels.",
            "The quiet outer line is the reported total across visible sources.",
            "The crisp inner line is authored commits",
            "the soft band between them is merges and deploys",
            "exact source-calendar coverage validates for every named source",
            "The lesson I carried over was pacing",
            "Receipts: full data and revision record",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)
        self.assertNotIn("five years", source.lower())
        self.assertNotIn("five-year", source.lower())
        self.assertNotIn("schema-3", source.lower())
        self.assertIn('class="project-story-disclosure"', source)
        self.assertEqual(source.count('class="site-experiment-ledger"'), 1)
        self.assertLess(source.index("## Two questions, one clock"), source.index('class="project-story-disclosure"'))
        self.assertLess(source.index('class="project-story-disclosure"'), source.index('class="project-story-beats"'))
        for commit in ("b4203f3ea", "71b8f4c89", "ed0d3ba40", "d3f13be35", "1b07cea4c", "6b4b7bd59", "7e224db12", "6edea07f4"):
            with self.subTest(commit=commit):
                self.assertIn(commit, source)

        self.assertNotIn("build-rhythm-combined-71b8f4c89-1440-light.png", source)
        self.assertFalse(
            (REPO_ROOT / "assets" / "img" / "project_pics" / "site-experiments" / "build-rhythm-combined-71b8f4c89-1440-light.png").exists()
        )

    def test_paper_constellation_story_preserves_lineage_privacy_and_two_geometries(self) -> None:
        source = (PROJECTS_DIR / "paper-constellation.md").read_text(encoding="utf-8")
        self.assertNotIn("stacked thread lists", source)
        self.assertEqual(source.count('class="project-story-beat"'), 3)
        self.assertIn("Three recurring research threads", source)
        self.assertIn("DesignWeaver to What Happened and Why", source)
        self.assertIn("On a phone, the threads run down the margin.", source)
        self.assertIn("Tap the workshop to see which ideas came together there.", source)
        self.assertIn("Select the workshop on desktop to see twelve connections. Four lead to papers, two to drafts and six to open questions.", source)
        self.assertNotIn("The map has eleven connections.", source)
        self.assertIn("These are reading aids, not rankings", source)
        self.assertIn("not evidence that one paper caused the other", source)
        self.assertIn("D3 force-directed SVG implementation", source)
        self.assertIn("graphics adjacency rather than an interaction-study claim", source)
        self.assertIn('class="project-story-comparison paper-constellation-evidence-pair"', source)
        self.assertIn('class="project-story-note project-story-note--privacy', source)
        self.assertIn('class="project-story-disclosure', source)
        for phrase in (
            "seven accepted papers",
            "nine anonymous future nodes",
            "twenty connections",
            "Nadieh Bremer",
            "Visual Cinnamon",
            "John Thompson",
            "6832a6a05b5ff2b6c692bb3f5e3654a535e4401e",
            'data-desktop-capture-date="2026-12-29"',
            'data-desktop-source-viewport="1440x1000"',
            'data-desktop-device-pixel-ratio="1"',
            'data-desktop-theme="light"',
            'data-desktop-view="constellation-active"',
            'data-desktop-state="no-paper-pinned"',
            'data-desktop-artifact-size="978x908"',
            'data-mobile-source-viewport="390x1000"',
            'data-mobile-theme="light"',
            'data-mobile-state="no-paper-pinned"',
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)

        desktop_asset = REPO_ROOT / "assets" / "img" / "project_pics" / "paper-constellation" / "paper-constellation-desktop-1440-light-2026-12-29.png"
        desktop_payload = desktop_asset.read_bytes()
        self.assertEqual((int.from_bytes(desktop_payload[16:20], "big"), int.from_bytes(desktop_payload[20:24], "big")), (978, 908))
        self.assertEqual(hashlib.sha256(desktop_payload).hexdigest(), "67b440438fc01d738fbbd11a0ce13f43b8a1b01ead4fb0990ca98803c81f6645")

    def test_story_primitives_keep_prose_and_evidence_on_separate_measures(self) -> None:
        components = STORY_COMPONENTS.read_text(encoding="utf-8")
        layout = STORY_LAYOUT.read_text(encoding="utf-8")
        for selector in (
            ".project-story-beats",
            ".project-story-comparison",
            ".project-storyboard",
            ".project-story-note",
            ".project-story-disclosure",
        ):
            with self.subTest(selector=selector):
                self.assertIn(selector, components)
                self.assertIn(selector, layout)
        self.assertIn("min-height: 2.75rem", components)
        self.assertIn("outline: var(--md-lite-focus-ring)", components)
        self.assertIn("max-width: min(100%, 72rem)", layout)
        self.assertIn("max-width: min(var(--measure-prose), 68ch)", layout)
        self.assertIn(".site-experiment-reproduce", layout)

    def test_truthful_teasers_are_tracked_for_newest_visual_experiments(self) -> None:
        for relative_path in (
            "assets/img/project_pics/paper-constellation/paper-constellation-desktop-1440-light-2026-12-29.png",
            "assets/img/project_pics/site-experiments/build-rhythm-commits-2026-09-29-1440-light.png",
            "assets/img/project_pics/site-experiments/homepage-desk-coast-2026-10-19.jpg",
            "assets/img/project_pics/graphics-performance/teaser.jpg",
            "assets/img/project_pics/scholar-lens/scholar-lens-designweaver-497b22266-1440-light.png",
            "assets/img/project_pics/wall-of-rejection/wall-of-rejection-dd801b99ca-700-noon-highlights-chi-open.png",
            "assets/img/project_pics/site-experiments/ikea-card-expanded.png",
        ):
            with self.subTest(relative_path=relative_path):
                path = REPO_ROOT / relative_path
                self.assertTrue(path.is_file(), f"missing {relative_path}")
                self.assertGreater(path.stat().st_size, 20_000)

    def test_paper_constellation_uses_a_truthful_mobile_runtime_crop(self) -> None:
        project_cards = yaml.safe_load(PROJECT_CARD_DATA.read_text(encoding="utf-8"))
        relative_path = project_cards["paper-constellation"]["mobile_teaser"].lstrip("/")
        self.assertEqual(
            relative_path,
            "assets/img/project_pics/paper-constellation/paper-constellation-mobile-trail-390-light-2026-12-29.png",
        )

        payload = (REPO_ROOT / relative_path).read_bytes()
        self.assertEqual(payload[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual((int.from_bytes(payload[16:20], "big"), int.from_bytes(payload[20:24], "big")), (360, 270))
        blob_hash = hashlib.sha1(f"blob {len(payload)}\0".encode() + payload).hexdigest()
        self.assertEqual(blob_hash, "f6e2d243ff03bb3b16e5025b5ae67078b6aa1f70")

        card_include = PROJECT_CARD_INCLUDE.read_text(encoding="utf-8")
        self.assertEqual(card_include.count("data-project-card-mobile-teaser"), 1)
        self.assertIn('media="(max-width: 767px)"', card_include)
        self.assertIn('srcset="{{ project_card_data.mobile_teaser | relative_url }}"', card_include)
        self.assertNotIn("mobile_teaser_alt", project_cards["paper-constellation"])
        self.assertEqual(
            project_cards["paper-constellation"]["teaser_alt"],
            "Paper Constellation preview showing accepted papers and anonymous future nodes across the Design, Evaluate, and Situate research threads",
        )
        self.assertNotIn("mobile_teaser_alt", card_include)
        self.assertIn('alt="{{ project_card_data.teaser_alt | default: project.title | escape }}"', card_include)

    def test_build_rhythm_teaser_matches_the_current_commit_capture(self) -> None:
        teaser = REPO_ROOT / "assets" / "img" / "project_pics" / "site-experiments" / "build-rhythm-commits-2026-09-29-1440-light.png"
        payload = teaser.read_bytes()
        self.assertEqual(payload[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual((int.from_bytes(payload[16:20], "big"), int.from_bytes(payload[20:24], "big")), (1330, 1142))
        blob_hash = hashlib.sha1(f"blob {len(payload)}\0".encode() + payload).hexdigest()
        self.assertEqual(blob_hash, "0ffdfb8d6f8cfe5e778e8b2b3d4da3147e8d30a0")

        source = (REPO_ROOT / "_projects" / "build-rhythm.md").read_text(encoding="utf-8")
        for phrase in (
            'data-evidence-kind="runtime-capture-live-data"',
            'data-capture-date="2026-09-29"',
            'data-capture-viewport="1440x1000"',
            'data-capture-theme="light"',
            'data-capture-interaction-state="three-years-readable-latest-label"',
            'width="1330" height="1142"',
            "Live code history, captured September 29, 2026.",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, source)
        for retired in ("not-retained", "interface anatomy", "data-asset-revision-commit", "build-rhythm-stage.png"):
            with self.subTest(retired=retired):
                self.assertNotIn(retired, source)
        self.assertNotIn("asset\u00e2", source)

    def test_paper_constellation_reproduction_guide_matches_mobile_trail(self) -> None:
        guide = (GUIDES_DIR / "paper-constellation-reproduction.md").read_text(encoding="utf-8")
        self.assertNotIn("ordered thread sections", guide)
        for phrase in (
            "one chronological vertical trail",
            "three visible Design, Evaluate, and Situate rails",
            "seven accepted-paper buttons",
            "nine anonymous future nodes",
            "seven secondary-membership stubs",
            "all twenty canonical edges",
            "measured anchors",
            "`ResizeObserver`",
            "immediately below its row",
            "restores focus to that paper button",
            "returns the detail panel to its neutral dock",
            "Hover or focus a question mark to trace its origins",
            "leaves the names of ongoing work private",
            "Scholar Lens synchronization",
            "rejection receipts",
            "major/minor sizing",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, guide)
        self.assertNotIn("paper\u00e2", guide)

    def test_homepage_desk_capture_pair_has_pinned_state_and_provenance(self) -> None:
        asset_root = REPO_ROOT / "assets" / "img" / "project_pics" / "site-experiments"
        expected_blobs = {
            "homepage-desk-2d-2026-07-16.png": "9d166020439832fd05f5db910003f37a7b307e6f",
            "homepage-desk-3d-2026-07-16.png": "5ef2444654bbaff5a8f5692e96e2d344e7db79ba",
        }
        payloads: dict[str, bytes] = {}

        for filename, expected_blob in expected_blobs.items():
            with self.subTest(filename=filename):
                payload = (asset_root / filename).read_bytes()
                payloads[filename] = payload
                self.assertEqual(payload[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual((int.from_bytes(payload[16:20], "big"), int.from_bytes(payload[20:24], "big")), (1440, 1000))
                blob_hash = hashlib.sha1(f"blob {len(payload)}\0".encode() + payload).hexdigest()
                self.assertEqual(blob_hash, expected_blob)

        self.assertNotEqual(payloads["homepage-desk-2d-2026-07-16.png"], payloads["homepage-desk-3d-2026-07-16.png"])
        # The card shows the house as it is now (October 19, 2026); the July pair stays in the story as its history.
        self.assertEqual(
            frontmatter(PROJECTS_DIR / "homepage-desk-scene.md").get("img"),
            "assets/img/project_pics/site-experiments/homepage-desk-coast-2026-10-19.jpg",
        )
        self.assertFalse((asset_root / "homepage-desk-depth.png").exists(), "the July teaser copy is retired")

        reproduced_sha256 = {
            "homepage-desk-588e36509-2d-2026-07-16.png": "4f8389dbab217d95b8b21ca6efb1b21f3a00afe3df52a6edc0150b471c344756",
            "homepage-desk-588e36509-3d-2026-07-16.png": "8e63f3d8d62e657c31e306e1bc76004ed694692e54914a87d4bbdb81c3b6a5f8",
        }
        for filename, expected_sha256 in reproduced_sha256.items():
            with self.subTest(filename=filename):
                payload = (asset_root / filename).read_bytes()
                self.assertEqual(payload[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual((int.from_bytes(payload[16:20], "big"), int.from_bytes(payload[20:24], "big")), (1440, 1000))
                self.assertEqual(hashlib.sha256(payload).hexdigest(), expected_sha256)

        case_study = (PROJECTS_DIR / "homepage-desk-scene.md").read_text(encoding="utf-8")
        self.assertEqual(case_study.count("data-desk-comparison-era="), 2)
        self.assertEqual(re.findall(r'data-desk-evidence-mode="([^"]+)"', case_study), ["2d", "3d", "2d", "3d"])
        self.assertIn('class="project-story-comparison desk-scene-evidence-pair"', case_study)
        self.assertIn('class="project-story-disclosure site-experiment-technical-details"', case_study)
        self.assertIn("exact-commit replay", case_study)
        self.assertIn("record the model context for each era", case_study)
        self.assertIn("rather than isolated model performance", case_study)
        self.assertNotIn('data-evidence-kind="historical-runtime-capture"', case_study)
        self.assertNotIn("not-retained", case_study)
        for phrase in (
            "homepage-desk-588e36509-2d-2026-07-16.png",
            "homepage-desk-588e36509-3d-2026-07-16.png",
            "homepage-desk-2d-2026-07-16.png",
            "homepage-desk-3d-2026-07-16.png",
            'data-source-commit="588e365090e883323d836f5da023f7d40632f096"',
            'data-capture-source="8fc9bf7d3"',
            'data-scene-checkpoint="1b07cea4c"',
            'data-capture-viewport="1440x1000"',
            'data-capture-theme="light"',
            'data-capture-state="yellow-submarine-stopped-zero-discoveries"',
            'data-capture-sequence="2d-then-mode-switch-only"',
            'data-capture-device-pixel-ratio="1"',
            'data-capture-device-pixel-ratio="3"',
            "2ffd379af",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, case_study)

    def test_origin_glint_survives_only_on_the_hidden_blog_portal(self) -> None:
        # Sirui retired the at-rest origin glint on 2026-10-12: beside widgets it read as a stray speck.
        # Origin stories stay reachable from the projects index; the hidden blog portal keeps its reveal.
        for relative_path in (
            "_pages/github-activity.md",
            "_pages/projects.md",
            "_includes/home/hero.liquid",
            "_includes/publications/paper_constellation.liquid",
            "_includes/publications/scholar_lens.liquid",
            "_includes/publications/wall_of_rejection.liquid",
        ):
            with self.subTest(relative_path=relative_path):
                source = (REPO_ROOT / relative_path).read_text(encoding="utf-8")
                self.assertNotIn("widget_origin_link.liquid", source)

        projects = (REPO_ROOT / "_pages" / "projects.md").read_text(encoding="utf-8")
        self.assertIn("{{ '/projects/ikea-project-cards/' | relative_url }}", projects)
        blog = (REPO_ROOT / "_pages" / "blog.md").read_text(encoding="utf-8")
        self.assertIn("/projects/dogtor-portal/", blog)
        self.assertIn("{% include widget_origin_link.liquid", blog)

        dog_script = (REPO_ROOT / "assets" / "js" / "blog-secret.js").read_text(encoding="utf-8")
        self.assertIn("hasDiscoveredPortal", dog_script)
        self.assertIn("revealOrigin", dog_script)


if __name__ == "__main__":
    unittest.main()
