from hashlib import sha256
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "bin"))
from version_stylesheets import version_stylesheets


class StylesheetVersionsTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.site = Path(temp.name)
        (self.site / "ai").mkdir()
        self.css = self.site / "assets/css"
        self.css.mkdir(parents=True)
        self.page = self.site / "blog/index.html"
        self.page.parent.mkdir()
        self.profile("/")

    def profile(self, base):
        data = {"canonical_profile": "https://example.org" + base}
        (self.site / "ai/publications.json").write_text(json.dumps(data), encoding="utf-8")

    def test_only_changed_output_gets_a_new_url(self):
        main = self.css / "main.css"
        main.write_bytes(b"body{color:navy}")
        (self.css / "papers.css").write_bytes(b"h2{color:teal}")

        def build(stamp, copy):
            head = "".join(f'<link rel="stylesheet" href="/assets/css/{sheet}.css?v={stamp}">' for sheet in ("main", "papers"))
            self.page.write_bytes((head + copy).encode())
            self.assertEqual(version_stylesheets(self.site), 1)
            result = self.page.read_bytes()
            self.assertTrue(result.endswith(copy.encode()))
            self.assertEqual(version_stylesheets(self.site), 0)
            return result.removesuffix(copy.encode())

        original = build("20261225102030", "First story")
        self.assertEqual(original, build("20261226123456", "Updated story"))
        previous = sha256(main.read_bytes()).hexdigest()[:20].encode()
        self.assertIn(previous, original)
        main.write_bytes(b"body{color:navy}.new{padding:1rem}")
        updated = sha256(main.read_bytes()).hexdigest()[:20].encode()
        self.assertEqual(build("20261227111111", "New section"), original.replace(previous, updated))

    def test_subpath_icon_preload_and_fallback_preserve_unrelated_markup(self):
        self.profile("/al-folio/")
        stamp = "20261227111111"
        path = f"/al-folio/assets/css/site-icons.css?v={stamp}"
        (self.css / "site-icons.css").write_bytes(b".icon{display:block}")
        (self.css / "tailwind.css").write_bytes(b".static{color:red}")
        (self.css / "main.css").write_bytes(b"")
        unchanged = (
            f'<!-- <link rel="stylesheet" href="{path}"> -->'
            f'<script>let x = \'<link rel="stylesheet" href="{path}">\'</script>'
            f'<textarea><link rel="stylesheet" href="{path}"></textarea>'
            f'<link rel="stylesheet" href="https://other.example{path}">'
            f'<link rel="stylesheet" href="/assets/css/site-icons.css?v={stamp}">'
            f'<link rel="stylesheet" href="/al-folio/assets/css/tailwind.css?v={stamp}">'
            f'<link rel="stylesheet" href="/al-folio/assets/css/main.css?v={stamp}">'
            f'<link rel="stylesheet" href="/al-folio/assets/css/papers.css?v={stamp}">'
            f'<link rel="stylesheet" href="{path}&amp;debug=1">'
            f'<link rel="preload" as="image" href="{path}">'
            f'<a href="{path}">Example</a>'
        )
        links = (
            f"<link rel='preload' as='style' href='{path}' onload=\"this.rel='stylesheet'\">\r\n"
            f'<noscript><link\n href="{path}" rel="stylesheet" /></noscript>'
        )
        self.page.write_bytes(("Café\r\n" + links + unchanged).encode())
        self.assertEqual(version_stylesheets(self.site), 1)
        expected = sha256((self.css / "site-icons.css").read_bytes()).hexdigest()[:20]
        self.assertEqual(self.page.read_bytes(), ("Café\r\n" + links.replace(stamp, expected) + unchanged).encode())

    def test_workflow_versions_after_purge_before_publish(self):
        workflow = (ROOT / ".github/workflows/deploy.yml").read_text(encoding="utf-8")
        step = workflow.index("python bin/version_stylesheets.py _site")
        self.assertLess(workflow.index("npx --no-install purgecss"), step)
        self.assertLess(step, workflow.index("github-pages-deploy-action"))

    def test_design_record_sheet_can_follow_the_head(self):
        css = b".record{display:grid}"
        (self.css / "design-record.css").write_bytes(css)
        local = "/assets/css/design-record.css?v="
        markup = (
            f'<head><link rel="stylesheet" href="{local}existing"></head>'
            f'<body><link rel="stylesheet" href="{local}20261229123456"></body>'
        )
        self.page.write_bytes(markup.encode())
        self.assertEqual(version_stylesheets(self.site), 1)
        self.assertEqual(self.page.read_bytes(), markup.replace("20261229123456", sha256(css).hexdigest()[:20]).encode())
