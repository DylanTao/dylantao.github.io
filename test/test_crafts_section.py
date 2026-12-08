"""The section once called Projects is named Crafts (Sirui, asked three times up to 2026-12-07).

The section's name changes everywhere a visitor, a screen reader or a search meets it. A single piece of work
is still a project, and every address stays the same: /projects/ and each project's own page.
"""

import re
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]


def read(relative_path):
    return (REPO_ROOT / relative_path).read_text(encoding="utf-8")


class CraftsSectionTest(unittest.TestCase):
    def test_index_page_is_named_crafts_at_the_same_address(self):
        front_matter = read("_pages/projects.md").split("---", 2)[1]
        self.assertRegex(front_matter, r"(?m)^title: crafts$", "the navigation label, lower case like the rest")
        self.assertRegex(front_matter, r"(?m)^display_title: Crafts\.$")
        self.assertRegex(front_matter, r"(?m)^permalink: /projects/$", "the address never changes")
        self.assertEqual(read("_config.yml").count("\n  projects:\n"), 1, "the collection keeps its name")

    def test_links_that_name_the_section_say_crafts(self):
        expectations = {
            "_pages/about.md": "label: View crafts",
            "_pages/404.md": ">Browse crafts</a>",
            "_includes/home/featured_work.liquid": ">All crafts</a>",
            "_layouts/page.liquid": ">All crafts</span>",
            "_includes/project_trail.liquid": '#deck/{{ page.parent }}">Crafts</a>',
            "_includes/header.liquid": 'data-ai-nav-link="projects">Crafts</a>',
        }
        for relative_path, expected in expectations.items():
            with self.subTest(relative_path=relative_path):
                self.assertIn(expected, read(relative_path))

    def test_no_visitor_facing_string_still_names_the_section_projects(self):
        stale = [
            ("_pages/about.md", "View projects"),
            ("_pages/404.md", "Browse projects"),
            ("_includes/home/featured_work.liquid", "All projects"),
            ("_layouts/page.liquid", "All projects"),
            ("_includes/project_trail.liquid", '">Projects</a>'),
            ("_includes/header.liquid", '">Projects</a>'),
            ("_includes/scripts.liquid", "Search projects"),
            ("_includes/distill_scripts.liquid", "Search projects"),
            ("_pages/ai.md", "· Projects<"),
            ("llms.txt", "## Projects"),
            ("llms-full.txt", "## Projects"),
        ]
        for relative_path, old in stale:
            with self.subTest(relative_path=relative_path, old=old):
                self.assertNotIn(old, read(relative_path))

    def test_search_finds_the_section_by_its_new_and_old_names(self):
        search = read("_includes/search_data.liquid.js")
        entry = re.search(r'id: "quick-projects",\s*title: "([^"]+)",\s*description: "([^"]+)"', search)
        self.assertIsNotNone(entry)
        self.assertEqual(entry.group(1), "Crafts")
        self.assertIn("projects", entry.group(2), "a visitor who types the old word still finds the section")
        self.assertIn('section: "Crafts",', search, "each project result sits under Crafts")
        self.assertNotIn('section: "Projects",', search)


if __name__ == "__main__":
    unittest.main()
