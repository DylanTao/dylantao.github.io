"""Compare the matched Walk views captured by views.cjs in four folders."""

from pathlib import Path
import csv
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

source = Path(sys.argv[1])
here = Path(__file__).resolve().parent


def photo(run, name):
    return Image.open(source / run / (name + ".png")).convert("RGB")


def frame(run, name):
    image = photo(run, name)
    assert image.size == (1024, 640)
    return np.asarray(image, dtype=np.int16)[100:555]


def stations(run):
    record = json.loads((source / run / "views.json").read_text(encoding="utf8"))
    assert record["light"] == "noon"
    return {v["name"]: v["stats"] for v in record["results"]}


first = stations("original")
last = stations("served")
assert len(first) == len(last) == 10
with (here / "walk.csv").open("w", newline="", encoding="utf8") as table:
    writer = csv.writer(table, lineterminator="\n")
    writer.writerow(["pose", "changed_over_5", "mean_channel_delta", "pixels"])
    for name, meta in first.items():
        assert meta["position"] == last[name]["position"] and meta["eye"] == last[name]["eye"], name
        diff = np.abs(frame("original", name) - frame("served", name))
        writer.writerow(
            [name, int((diff.max(axis=2) > 5).sum()), round(float(diff.mean()), 4), diff.shape[0] * diff.shape[1]]
        )

pair = Image.new("RGB", (1348, 886), "#f5f2ec")
pen = ImageDraw.Draw(pair)
try:
    font = ImageFont.truetype("segoeui.ttf", 22)
except OSError:
    font = ImageFont.load_default()
for i, (run, title) in enumerate((("original", "Before"), ("served", "After"))):
    x = 12 + 668 * i
    pen.text((x, 9), title, font=font, fill="#232d31")
    for j, (shot, box) in enumerate(
        [("west", (270, 282, 926, 550)), ("east", (96, 300, 752, 568)), ("pool", (37, 109, 693, 377))]
    ):
        pair.paste(photo(run, shot).crop(box), (x, 46 + 280 * j))
pair.save(here / "rock.webp", quality=93, method=6)

if (source / "third").is_dir() and (source / "round").is_dir():
    test = Image.new("RGB", (910, 428))
    for i, run in enumerate(("third", "round")):
        for j, (shot, box) in enumerate([("east", (92, 330, 547, 544)), ("pool", (27, 171, 482, 385))]):
            test.paste(photo(run, shot).crop(box), (455 * i, j * 214))
    test.save(here / "edges.webp", lossless=True)
