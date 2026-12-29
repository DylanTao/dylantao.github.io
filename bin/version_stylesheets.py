"""Replace this site's build timestamps with versions of the final, purged stylesheets."""

from __future__ import annotations

import argparse
import json
import re
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit


class StylesheetLinks(HTMLParser):
    """Locate only real link tags. Keep the original markup, including its whitespace."""

    CDATA_CONTENT_ELEMENTS = ("script", "style", "title", "textarea")

    def __init__(self, html: str, versions: dict[str, str]):
        super().__init__(convert_charrefs=False)
        self.versions = versions
        self.edits: list[tuple[int, int, str]] = []
        self.lines = [0, *(match.end() for match in re.finditer("\n", html))]
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag != "link":
            return
        attributes = dict(attrs)
        # The icon font has a style preload and a noscript stylesheet fallback.
        rel = (attributes.get("rel") or "").lower()
        if rel != "stylesheet" and not (rel == "preload" and attributes.get("as") == "style"):
            return
        href = attributes.get("href") or ""
        path, _, stamp = href.partition("?v=")
        if path not in self.versions or not re.fullmatch(r"[0-9]{14}", stamp):
            return
        raw = self.get_starttag_text()
        if raw.count(href) != 1:
            return
        line, column = self.getpos()
        offset = self.lines[line - 1] + column + raw.index(href) + len(path) + len("?v=")
        self.edits.append((offset, offset + len(stamp), self.versions[path]))


def version_stylesheets(site: Path) -> int:
    # Use the generated profile so --baseurl overrides are honored too.
    profile = json.loads((site / "ai/publications.json").read_bytes())["canonical_profile"]
    base = urlsplit(profile).path.rstrip("/")
    versions = {}
    for source in (Path(__file__).resolve().parents[1] / "assets/css").glob("*.scss"):
        sheet = site / "assets/css" / source.with_suffix(".css").name
        if sheet.is_file() and sheet.stat().st_size:
            versions[f"{base}/assets/css/{sheet.name}"] = sha256(sheet.read_bytes()).hexdigest()[:20]

    changed = 0
    for page in site.rglob("*.html"):
        html = page.read_bytes().decode("utf-8")
        last = html.rfind(".css?v=")
        if last == -1 or f"{base}/assets/css/" not in html:
            continue
        # Most pages need only their head parsed. Design records can link a
        # stylesheet in the body, so stop early only after the last candidate.
        end = html.find("</head>", last)
        edits = StylesheetLinks(html if end == -1 else html[:end], versions).edits
        if edits:
            for start, end, version in reversed(edits):
                html = html[:start] + version + html[end:]
            page.write_bytes(html.encode("utf-8"))
            changed += 1
    return changed


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, help="Jekyll output directory after PurgeCSS")
    print(f"Versioned stylesheets on {version_stylesheets(parser.parse_args().site)} HTML pages.")
