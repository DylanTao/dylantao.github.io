"""Build the site's small icon fonts from the original, local files.

python bin/subset_site_icons.py write  # requires fontTools and brotli
python bin/subset_site_icons.py check  # compare every selected outline and advance

The browser can still use the complete fonts. No dependency is added to the site build.
"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import re

from fontTools import subset
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets/fonts/site-icons"

# Icons in the page templates, shortcode content, social links and controls.
ICONS = {
    "solid": ("assets/webfonts/fa-solid-900.woff2", """
        arrow-left arrow-right arrow-up-right-from-square backward-step building-columns
        calendar calendar-alt cart-shopping chevron-down chevron-left chevron-right
        circle-info circle-xmark envelope expand file-circle-xmark file-lines file-zipper
        forward-step hashtag heart-crack laptop layer-group location-dot pause pen-nib
        person-walking plane-circle-xmark play rotate-left star star-half-stroke stop
        table-cells-large tag thumbtack user-graduate volume-low volume-xmark xmark
    """),
    "brands": ("assets/webfonts/fa-brands-400.woff2", "amazon bluesky github goodreads-g linkedin x-twitter"),
    "academic": ("assets/fonts/academicons.ttf", "cv google-scholar"),
}


def points(key, names):
    if key == "academic":
        sheet = (ROOT / "assets/css/academicons.min.css").read_text(encoding="utf8")
        pairs = re.findall(r'\.ai-([\w-]+):before\s*\{content: "\\([\da-f]+)"', sheet)
    else:
        sheet = (ROOT / "_sass/font-awesome/_variables.scss").read_text(encoding="utf8")
        pairs = re.findall(r"(?m)^\$var-([\w-]+):\s*\\([\da-f]+);", sheet)
    lookup = dict(pairs)
    return {name: int(lookup[name], 16) for name in names.split()}


def build(src, output, family, codes):
    font = TTFont(src, recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.drop_tables.append("FFTM")
    worker = subset.Subsetter(options=options)
    worker.populate(unicodes=codes)
    worker.subset(font)
    # Derivatives have their own names in both OpenType and CFF, including the
    # subset of Academicons, whose original name is reserved.
    postscript = family.replace(" ", "")
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16):
            value = postscript if record.nameID == 6 else family
            record.string = value.encode(record.getEncoding())
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames[0] = postscript
        cff.topDictIndex[0].FullName = family
        cff.topDictIndex[0].FamilyName = family
    font.flavor = "woff2"
    font.save(output)


def drawing(font, code):
    glyphs = font.getGlyphSet()
    glyph = glyphs[font.getBestCmap()[code]]
    pen = RecordingPen()
    glyph.draw(pen)
    return glyph.width, pen.value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("write", "check"))
    write = parser.parse_args().mode == "write"
    if write:
        DEST.mkdir(exist_ok=True, parents=True)
    records = {}
    for key, (source, names) in ICONS.items():
        src = ROOT / source
        output = DEST / (key + ".woff2")
        family = "Portfolio " + key.title()
        icons = points(key, names)
        if write:
            build(src, output, family, icons.values())
        original, small = TTFont(src), TTFont(output)
        if small["name"].getDebugName(1) != family or set(small.getBestCmap()) != set(icons.values()):
            raise ValueError(f"{output.name} family or coverage differs")
        for name, code in icons.items():
            if drawing(original, code) != drawing(small, code):
                raise ValueError(f"{output.name}: {name} outline or width differs")
        print(f"{output.name}: {len(icons)} icons, {src.stat().st_size} -> {output.stat().st_size} bytes")
        records[key] = {
            "source": source,
            "sourceSha256": sha256(src.read_bytes()).hexdigest(),
            "sha256": sha256(output.read_bytes()).hexdigest(),
            "family": family,
            "icons": icons,
        }
    provenance = DEST / "provenance.json"
    if write:
        provenance.write_bytes((json.dumps(records, indent=2) + "\n").encode("utf8"))
    elif records != json.loads(provenance.read_text(encoding="utf8")):
        raise ValueError("Icon assets and provenance differ")


if __name__ == "__main__":
    main()
