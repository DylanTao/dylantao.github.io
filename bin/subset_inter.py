"""Make the small copies of the site's Inter files, and say which built pages still need the whole ones.

bin/prepare_inter.py fetches Inter and converts it. This script reads its two results in
assets/fonts/inter/ and writes beside each a copy that holds only the characters in SMALL: Latin
letters, punctuation, and the arrows and signs this site's pages use. Every layout feature and both
variation axes are kept, so a character drawn from a small file looks the same as from the whole one.
_sass/_reading.scss gives each small file the unicode-range printed here and each whole file the rest
of what Inter draws, so a browser fetches a whole file only for a page that shows such a character.

    python bin/subset_inter.py write            the small files, provenance.json and the two lists in
                                                _sass/_reading.scss (then run Prettier on those two)
    python bin/subset_inter.py check            files, provenance.json and _reading.scss agree with SMALL
    python bin/subset_inter.py report [_site]   characters in the built pages' text that only the whole
                                                files draw (bin/list_font_fetches.cjs asks the browser,
                                                which also knows the marks it draws by itself)

Needs fontTools and brotli (pip install fonttools brotli). The site's build does not need them.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "assets/fonts/inter"
SASS = ROOT / "_sass/_reading.scss"
PAIRS = [("Inter.woff2", "Inter-Latin.woff2"), ("Inter-Italic.woff2", "Inter-Italic-Latin.woff2")]

# The characters of the small files, as inclusive ranges. A range may name characters Inter does not
# draw; the small file then simply lacks them. Chosen on December 10, 2026 from `report` on the built
# site and from what Chromium fetched for each page (bin/list_font_fetches.cjs).
SMALL = [
    (0x0020, 0x007E),  # Basic Latin
    (0x00A0, 0x017F),  # Latin-1 Supplement and Latin Extended-A: accented names in citations
    (0x02BB, 0x02BC),  # modifier apostrophes
    (0x02C6, 0x02C7),  # circumflex and caron as letters
    (0x02D8, 0x02DD),  # spacing accents
    (0x0300, 0x030C),  # combining accents
    (0x2000, 0x206F),  # General Punctuation: dashes, quotes, ellipsis, thin spaces, primes
    (0x20AC, 0x20AC),  # euro
    (0x2122, 0x2122),  # trade mark
    (0x2190, 0x2199),  # arrows in the eight directions
    (0x21A9, 0x21AA),  # hooked arrows (footnote returns)
    (0x2212, 0x2212),  # minus
    (0x2215, 0x2215),  # division slash
    (0x2248, 0x2248),  # almost equal
    (0x2260, 0x2265),  # not equal, less or equal, greater or equal
    # Marks a browser draws by itself, in the text font: the square and the hollow bullet of a list, the
    # triangles of a <details> summary, and the dot of a password field. No page's text holds them, so
    # `report` cannot see them; bin/list_font_fetches.cjs can, because it asks the browser.
    (0x25AA, 0x25AA),
    (0x25B8, 0x25B8),
    (0x25BE, 0x25BE),
    (0x25C2, 0x25C2),
    (0x25CF, 0x25CF),
    (0x25E6, 0x25E6),
    (0xFEFF, 0xFEFF),
    (0xFFFD, 0xFFFD),
]
# Neighbouring characters of the whole files are written as one range when no more than this many
# code points lie between them and none of those is in SMALL. It halves the list. A page that shows
# one of the few undrawn characters in such a gap fetches a whole file and then falls back, as today.
REST_GAP = 4


def small_set() -> set[int]:
    return {cp for first, last in SMALL for cp in range(first, last + 1)}


def as_ranges(codepoints, gap: int = 0, keep_out: set[int] | None = None) -> list[tuple[int, int]]:
    """Sorted code points as inclusive ranges, joining across gaps of at most `gap` that avoid keep_out."""
    ranges: list[tuple[int, int]] = []
    for cp in sorted(set(codepoints)):
        if ranges:
            first, last = ranges[-1]
            between = range(last + 1, cp)
            if len(between) <= gap and not (keep_out and any(b in keep_out for b in between)):
                ranges[-1] = (first, cp)
                continue
        ranges.append((cp, cp))
    return ranges


def css_ranges(ranges) -> str:
    return ", ".join(f"U+{a:04X}" if a == b else f"U+{a:04X}-{b:04X}" for a, b in ranges)


def read_cmap(path: Path) -> set[int]:
    from fontTools.ttLib import TTFont

    font = TTFont(path, lazy=True)
    try:
        return set(font.getBestCmap())
    finally:
        font.close()


def rest_ranges() -> list[tuple[int, int]]:
    """Everything either whole file draws outside SMALL: one list for the upright and the italic file."""
    small = small_set()
    drawn = set().union(*(read_cmap(FONTS / whole_name) for whole_name, _ in PAIRS))
    return as_ranges(drawn - small, gap=REST_GAP, keep_out=small)


def make_small(whole: Path, small: Path) -> None:
    from fontTools import subset
    from fontTools.ttLib import TTFont

    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.notdef_outline = True
    # Keep the glyph names (the `post` table's format 2). Cut without them, the small files drew some letters
    # with other shading in Chromium on macOS at one device pixel a pixel, up to 108 of 255 levels on single
    # pixels, although every outline is the same; with them every pixel matches (December 11, 2026,
    # bin/compare_font_drawing.cjs). They cost about 4 KB a file.
    options.glyph_names = True
    # The timestamp and the font-wide box stay as in the whole file, so the same tools give the same bytes.
    font = TTFont(whole, recalcTimestamp=False, recalcBBoxes=False)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=sorted(small_set() & set(font.getBestCmap())))
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(small)
    font.close()


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def facts(whole: Path, small: Path) -> dict:
    """What `check` compares: the small file draws SMALL and nothing else, with the whole file's measures."""
    from fontTools.ttLib import TTFont

    a, b = TTFont(whole), TTFont(small)
    try:
        measures = [("hhea", "ascent"), ("hhea", "descent"), ("hhea", "lineGap"), ("head", "unitsPerEm")]
        measures += [("OS/2", key) for key in ("sTypoAscender", "sTypoDescender", "sTypoLineGap", "usWinAscent", "usWinDescent", "sxHeight", "sCapHeight")]
        return {
            "characters": len(b.getBestCmap()),
            "whole_characters": len(a.getBestCmap()),
            "glyphs": b["maxp"].numGlyphs,
            "whole_glyphs": a["maxp"].numGlyphs,
            "expected": sorted(small_set() & set(a.getBestCmap())) == sorted(b.getBestCmap()),
            "measures_match": all(getattr(a[t], k) == getattr(b[t], k) for t, k in measures),
            "axes": [(x.axisTag, x.minValue, x.maxValue) for x in b["fvar"].axes] == [(x.axisTag, x.minValue, x.maxValue) for x in a["fvar"].axes],
            # The subsetter drops a feature only when none of its rules can act on a glyph that is kept.
            "features_left_out": sorted(
                {f.FeatureTag for t in ("GSUB", "GPOS") if t in a for f in a[t].table.FeatureList.FeatureRecord}
                - {f.FeatureTag for t in ("GSUB", "GPOS") if t in b for f in b[t].table.FeatureList.FeatureRecord}
            ),
            "tables_match": sorted(a.keys()) == sorted(b.keys()),
        }
    finally:
        a.close()
        b.close()


def sass_blocks() -> dict[str, str]:
    """file name -> its unicode-range in _sass/_reading.scss ('' when the block has none)."""
    found = {}
    for block in re.findall(r"@font-face\s*\{[^}]*\}", SASS.read_text(encoding="utf-8")):
        name = re.search(r'fonts/inter/([\w-]+\.woff2)', block)
        if name:
            listed = re.search(r"unicode-range:\s*([^;]+);", block)
            found[name.group(1)] = " ".join(listed.group(1).split()) if listed else ""
    return found


def sync_sass(rest: str) -> None:
    """Put the two lists into the Inter @font-face rules of _sass/_reading.scss."""
    wanted = {small: css_ranges(SMALL) for _, small in PAIRS} | {whole: rest for whole, _ in PAIRS}

    def fix(match: re.Match) -> str:
        block = match.group(0)
        name = re.search(r"fonts/inter/([\w-]+\.woff2)", block)
        if not name or name.group(1) not in wanted:
            return block
        if "unicode-range" not in block:
            raise SystemExit(f"_sass/_reading.scss: the @font-face of {name.group(1)} has no unicode-range to update")
        return re.sub(r"unicode-range:\s*[^;]+;", f"unicode-range: {wanted[name.group(1)]};", block)

    SASS.write_text(re.sub(r"@font-face\s*\{[^}]*\}", fix, SASS.read_text(encoding="utf-8")), encoding="utf-8")


def write() -> int:
    import fontTools

    provenance_path = FONTS / "provenance.json"
    provenance = json.loads(provenance_path.read_text(encoding="utf-8"))
    recorded = []
    rest = css_ranges(rest_ranges())
    for whole_name, small_name in PAIRS:
        whole, small = FONTS / whole_name, FONTS / small_name
        make_small(whole, small)
        info = facts(whole, small)
        recorded.append(
            {
                "file": small_name,
                "from": whole_name,
                "fromSha256": sha256(whole),
                "sha256": sha256(small),
                "characters": info["characters"],
                "glyphs": info["glyphs"],
                "featuresLeftOut": info["features_left_out"],
                "unicodeRange": css_ranges(SMALL),
                "restOfWholeFile": rest,
            }
        )
        print(f"{small_name}: {small.stat().st_size:,} B ({info['characters']} characters, {info['glyphs']} glyphs) from {whole_name}: {whole.stat().st_size:,} B ({info['whole_characters']} characters, {info['whole_glyphs']} glyphs)")
        print(f"  features of the whole file that act on none of these characters: {', '.join(info['features_left_out']) or 'none'}")
    print(f"unicode-range of the small files:\n  {css_ranges(SMALL)}")
    print(f"unicode-range of the whole files:\n  {rest}")
    provenance["subsets"] = {
        "made_by": "bin/subset_inter.py write",
        "tool": f"fontTools {fontTools.version} subsetter, WOFF2; both variation axes, the name table and every layout feature that acts on a kept character",
        "assets": recorded,
    }
    provenance_path.write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    sync_sass(rest)
    print("Wrote the small files, provenance.json and the lists in _sass/_reading.scss. Now run Prettier on the last two.")
    return 0


def check() -> int:
    problems = []
    provenance = json.loads((FONTS / "provenance.json").read_text(encoding="utf-8"))
    recorded = {entry["file"]: entry for entry in provenance.get("subsets", {}).get("assets", [])}
    blocks = sass_blocks()
    rest = css_ranges(rest_ranges())
    for whole_name, small_name in PAIRS:
        whole, small = FONTS / whole_name, FONTS / small_name
        if not small.exists():
            problems.append(f"{small_name} is missing: run `python bin/subset_inter.py write`")
            continue
        info = facts(whole, small)
        entry = recorded.get(small_name, {})
        if not info["expected"]:
            problems.append(f"{small_name} does not hold exactly the characters of SMALL that {whole_name} draws")
        if not info["measures_match"] or not info["axes"] or not info["tables_match"]:
            problems.append(f"{small_name} has other line measures, variation axes or tables than {whole_name}")
        if info["features_left_out"] != entry.get("featuresLeftOut"):
            problems.append(f"{small_name} leaves out {info['features_left_out']}, and provenance.json records {entry.get('featuresLeftOut')}")
        if entry.get("sha256") != sha256(small) or entry.get("fromSha256") != sha256(whole):
            problems.append(f"provenance.json does not record the present {small_name} and {whole_name}")
        if blocks.get(small_name) != css_ranges(SMALL):
            problems.append(f"_sass/_reading.scss gives {small_name} another unicode-range than SMALL")
        if blocks.get(whole_name) != rest:
            problems.append(f"_sass/_reading.scss gives {whole_name} another unicode-range than the rest of its characters")
    for problem in problems:
        print(problem)
    print("Inter's small files, provenance.json and _sass/_reading.scss agree." if not problems else f"{len(problems)} problem(s).")
    return 1 if problems else 0


class _Text(HTMLParser):
    """The text a page shows in the text font: no scripts, styles, templates, head, formulas or code, and no attributes."""

    SKIP = {"script", "style", "template", "head", "math", "code", "pre", "kbd", "samp"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.characters: set[str] = set()

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP:
            self.depth += 1

    def handle_endtag(self, tag):
        if tag in self.SKIP and self.depth:
            self.depth -= 1

    def handle_data(self, data):
        if not self.depth:
            self.characters.update(data)


# Other people's libraries carry whole alphabets and key tables that no page of this site shows.
LIBRARIES = ("/vendor/", "/distillpub/", "/al_search/", "/mathjax", "/bootstrap", "/jquery", "/three", "/gsap/")


def report(site: Path) -> int:
    whole = read_cmap(FONTS / "Inter.woff2") | read_cmap(FONTS / "Inter-Italic.woff2")
    small = small_set()

    def outside(characters) -> set[str]:
        # The private use area holds icon fonts' own code points, which no text font draws for them.
        return {ch for ch in characters if ord(ch) in whole and ord(ch) not in small and not 0xE000 <= ord(ch) <= 0xF8FF}

    in_pages: dict[str, list[str]] = {}
    pages = sorted(site.rglob("*.html"))
    needing = []
    for page in pages:
        parser = _Text()
        parser.feed(page.read_text(encoding="utf-8", errors="replace"))
        found = outside(parser.characters)
        if found:
            needing.append("/" + str(page.relative_to(site)))
        for ch in found:
            in_pages.setdefault(ch, []).append("/" + str(page.relative_to(site)))
    in_files: dict[str, set[str]] = {}
    others = [p for kind in ("*.css", "*.js", "*.mjs", "*.json") for p in sorted((site / "assets").rglob(kind))]
    read = 0
    for path in others:
        name = "/" + str(path.relative_to(site))
        if any(part in name for part in LIBRARIES) or path.stat().st_size > 3_000_000:
            continue
        read += 1
        found = outside(set(path.read_text(encoding="utf-8", errors="replace")))
        if found:
            in_files[name] = found
    print(f"{len(pages)} pages and {read} of the site's own stylesheets, scripts and data files read under {site}.")
    print(f"Inter draws {len(whole)} characters; the small files hold {len(small & whole)} of them.")
    print(f"{len(needing)} of {len(pages)} pages show a character that only the whole files draw.")
    for ch in sorted(in_pages, key=lambda c: (-len(in_pages[c]), ord(c))):
        places = in_pages[ch]
        print(f"  U+{ord(ch):04X} {ch} {unicodedata.name(ch, '?').lower()}: {len(places)} page(s), e.g. {places[0]}")
    if needing:
        print("Those pages: " + ", ".join(needing))
    print(f"{len(in_files)} own file(s) hold such a character (a script may show it on any page):")
    for name, found in sorted(in_files.items()):
        print(f"  {name}: " + " ".join(f"{ch} U+{ord(ch):04X}" for ch in sorted(found)))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("action", choices=["write", "check", "report"])
    parser.add_argument("site", nargs="?", default=str(ROOT / "_site"))
    args = parser.parse_args()
    if args.action == "write":
        return write()
    if args.action == "check":
        return check()
    return report(Path(args.site).resolve())


if __name__ == "__main__":
    sys.exit(main())
