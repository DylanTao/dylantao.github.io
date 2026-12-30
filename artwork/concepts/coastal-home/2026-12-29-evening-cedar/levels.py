"""Read the projected underside samples and the view from the sofa."""

import csv
from pathlib import Path
import json
from statistics import median
import sys

from PIL import Image

out = Path(sys.argv[1])
points = json.loads((out / "samples.json").read_text())


def luma(pixel):
    r, g, b = pixel
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def summary(values):
    data = sorted(values)
    return [
        round(v, 1)
        for v in [data[len(data) // 10], median(data), data[len(data) * 9 // 10]]
    ]


def read(img, uv):
    u, v, d = uv
    if d <= 0 or not (0 <= u < 1 and 0 <= v < 1):
        return None
    return luma(img.getpixel((int(u * img.width), int(v * img.height))))


def swatch(img, x, y, w, h):
    patch = img.crop(
        (
            round(img.width * x),
            round(img.height * y),
            round(img.width * (x + w)),
            round(img.height * (y + h)),
        )
    )
    pixels = patch.get_flattened_data() if hasattr(patch, "get_flattened_data") else patch.getdata()
    return [luma(c) for c in pixels]


with (out / "levels.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(
        ["view", "hour", "fixture", "sample", "points", "p10", "median", "p90"]
    )
    for file in sorted(out.glob("*.png")):
        if file.stem.count("-") != 2:
            continue
        view, hour, fixture = file.stem.split("-")
        if view not in points:
            continue
        image = Image.open(file).convert("RGB")
        patches = {}
        if view == "sea":
            patches["cedar"] = [
                read(image, p) for x, p in points[view]["cedar"] if abs(x) < 4.60
            ]
        elif view == "sofa":
            patches["sky"] = swatch(image, 0.47, 0.34, 0.092, 0.118)
            patches["soffit"] = swatch(image, 0.456, 0.009, 0.12, 0.065)
            patches["water"] = swatch(image, 0.465, 0.557, 0.095, 0.022)
        elif view == "pool":
            patches["cedar"] = swatch(image, 0.20, 0.014, 0.60, 0.067)
            patches["table"] = swatch(image, 0.55, 0.695, 0.061, 0.05)
            patches["light"] = swatch(image, 0.747, 0.618, 0.023, 0.025)
        for name, values in patches.items():
            assert None not in values and len(values) > 10
            writer.writerow([view, hour, fixture, name, len(values), *summary(values)])
