"""Compare the three sweeps captured by sky.cjs. Write CSV to standard output."""

import csv
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

folder = Path(sys.argv[1])
rows = json.loads((folder / "motion.json").read_bytes())["frames"]
assert len(rows) == 45


def reflection(frame):
    passes = [
        p
        for name, p in frame["passes"].items()
        if name.startswith("other camera") and "384×384" in name
    ]
    return tuple(sum(p[field] for p in passes) for field in ("calls", "triangles"))


def compare(index, other):
    def read(i):
        with Image.open(folder / f"{i}.png") as im:
            return im.convert("RGB")

    delta = ImageChops.difference(read(index), read(other))
    return round(sum(ImageStat.Stat(delta).mean) / 3, 5)


writer = csv.writer(sys.stdout, lineterminator="\n")
writer.writerow(
    [
        "frame",
        "pitch_rad",
        "mirror",
        "draws_saved",
        "triangles_saved",
        "mae_first",
        "mae_repeat",
    ]
)
for i in range(15):
    a, current, b = rows[i::15]
    assert a["pitch"] == current["pitch"] == b["pitch"]
    assert a["control"] and b["control"] and not current["control"]
    assert reflection(a) == reflection(b)
    calls, triangles = (p - q for p, q in zip(reflection(b), reflection(current)))
    errors = ["", ""]
    if i in (0, 2, 4, 6, 7, 10, 11, 12, 14):
        errors = [compare(15 + i, i), compare(15 + i, 30 + i)]
        assert errors[1] == 0, (i, errors)
    writer.writerow(
        [i, current["pitch"], current["mirror"]["active"], calls, triangles, *errors]
    )
