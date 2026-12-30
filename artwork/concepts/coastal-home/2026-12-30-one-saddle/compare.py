"""Compare public exercise views at the same local time and camera."""
import csv
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

before, after, out = map(Path, sys.argv[1:])
out.mkdir(exist_ok=True, parents=True)
runs = [json.loads((folder / "gym.json").read_text(encoding="utf8")) for folder in (before, after)]
assert all(not run["errors"] for run in runs)
states = [{item["id"]: item for item in run["results"]} for run in runs]
views = ("riding", "rowing")
for name in views:
    for run in states:
        assert run[name]["room"] == "gym" and run[name]["cardio"]["active"] == name
    assert states[0][name]["camera"] == states[1][name]["camera"]

# Same screen regions. First column retains the two overlapping seats.
box = (125, 374, 365, 516)
board = Image.new("RGB", (968, 284), "#231f1c")
for col, folder in enumerate((before, after)):
    src = Image.open(folder / "rowing.png").convert("RGB")
    assert src.size == (1024, 640)
    tile = src.crop(box).resize((480, 284), Image.Resampling.NEAREST)
    board.paste(tile, (488 * col, 0))
board.save(out / "saddle.webp", lossless=True)

rows = []
for start, end in (("rowing", "orbit"), ("orbit", "near")):
    a, b = [Image.open(after / f"{key}.png").convert("RGB").crop((0, 80, 1024, 540)) for key in (start, end)]
    diff = ImageStat.Stat(ImageChops.difference(a, b))
    mean = sum(diff.mean) / 3
    assert min(ImageStat.Stat(frame.convert("L")).stddev[0] for frame in (a, b)) > 8
    assert mean > 2
    rows.append((start, end, round(mean, 3), round(states[1][start]["fov"], 2), round(states[1][end]["fov"], 2)))
assert states[1]["orbit"]["camera"] != states[1]["rowing"]["camera"]
assert states[1]["orbit"]["fov"] > states[1]["near"]["fov"]
with (out / "results.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(("from", "to", "mean_absolute_rgb_change", "start_fov_deg", "end_fov_deg"))
    writer.writerows(rows)
