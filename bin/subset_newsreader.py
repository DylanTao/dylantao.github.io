"""Build the Field notes heading font with the same repertoire and layout settings as Inter."""
import argparse
from pathlib import Path
import re

from subset_inter import REST_GAP, SMALL, as_ranges, css_ranges, facts, make_small, read_cmap, small_set

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / "assets/fonts/newsreader/Newsreader.woff2"
LATIN = FONT.with_name("Newsreader-Latin.woff2")
STYLE = ROOT / "_sass/_coastal-media.scss"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Rebuild the font and print the CSS ranges.")
    args = parser.parse_args()
    if args.write:
        make_small(FONT, LATIN)
    result = facts(FONT, LATIN)
    print(result, LATIN.stat().st_size, "bytes")
    if not all(result[name] for name in ("expected", "measures_match", "axes")):
        raise SystemExit("Character coverage, metrics or axes changed.")
    remaining = as_ranges(read_cmap(FONT) - small_set(), gap=REST_GAP, keep_out=small_set())
    css = STYLE.read_text(encoding="utf-8")
    for font, ranges in [(LATIN, SMALL), (FONT, remaining)]:
        expected = css_ranges(ranges)
        if args.write:
            print(font.name, expected)
        else:
            block = css.split("/" + font.name + '"', 1)[-1].split("}", 1)[0]
            if "unicode-range:" not in block or re.sub(r"\s+", "", block.split("unicode-range:")[1].split(";")[0]) != expected.replace(" ", ""):
                raise SystemExit("Check the unicode-range of " + font.name)


if __name__ == "__main__":
    main()
