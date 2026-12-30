"""Compare the same Walk cameras in the old and revised finish, and check the latter at night."""

from pathlib import Path
import csv
import json
import sys
from PIL import Image, ImageStat, ImageDraw, ImageFont

source = Path(sys.argv[1])
target = Path(sys.argv[2])
target.mkdir(exist_ok=True, parents=True)
captures = {}
for kind in ["paired", "served", "night"]:
    record = json.loads((source / kind / "views.json").read_text())
    assert not record["errors"]
    assert record["light"] == ("night" if kind == "night" else "noon")
    captures[kind] = {row["name"]: row["stats"] for row in record["results"]}
    (target / (kind + ".json")).write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf8"
    )


def capture(kind, view):
    assert captures[kind][view] == captures["paired"][view], (kind, view)
    img = Image.open(source / kind / (view + ".png")).convert("RGB")
    assert img.size == (1024, 640)
    return img


def text_font(pt):
    for family in ["segoeui.ttf", "DejaVuSans.ttf"]:
        try:
            return ImageFont.truetype(family, pt)
        except OSError:
            pass
    return ImageFont.load_default()


samples = [
    ("Upper stone", (478, 558, 534, 571)),
    ("Upper edge", (478, 541, 534, 549)),
    ("Upper groove", (478, 553, 534, 555)),
    ("Lower stone", (478, 493, 534, 506)),
    ("Lower edge", (478, 476, 534, 482)),
    ("Lower groove", (478, 484, 534, 486)),
]
with (target / "steps.csv").open("w", newline="", encoding="utf8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["view", "area", "x0", "y0", "x1_exclusive", "y1_exclusive", "mean_grey_0_255", "sd_grey_0_255"])
    for kind in captures:
        exit_image = capture(kind, "exit").convert("L")
        for name, box in samples:
            stat = ImageStat.Stat(exit_image.crop(box))
            w.writerow([kind, name, *box, round(stat.mean[0], 2), round(stat.stddev[0], 2)])

board = Image.new("RGB", (1280, 904), "#f6f4ef")
draw = ImageDraw.Draw(board)
for i, label in enumerate(["Previous finish", "Cut sandstone"]):
    x = 22 + 620 * i
    draw.text((x, 14), label, font=text_font(24), fill="#24373c")
    kind = ["paired", "served"][i]
    for y, view, box in [(61, "steps", (200, 172, 810, 452)), (350, "exit", (164, 345, 774, 568))]:
        board.paste(capture(kind, view).crop(box), (x, y))
    draw.text(
        (x, 588), ["From the beach at noon", "From the beach at 8 pm"][i], font=text_font(21), fill="#24373c"
    )
    board.paste(capture(["served", "night"][i], "in").crop((207, 326, 817, 569)), (x, 636))
board.save(target / "steps.webp", quality=94)
