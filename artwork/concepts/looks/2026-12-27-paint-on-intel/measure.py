"""Summarize matched GPU queries and the position of the window shadow."""

import csv
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def wall(path):
    crop = np.asarray(Image.open(path).convert("RGB"), dtype=float)[70:180, 491:610] / 255
    y = np.where(crop > 0.04045, ((crop + 0.055) / 1.055) ** 2.4, crop / 12.92) @ [
        0.2126,
        0.7152,
        0.0722,
    ]
    return 491 + (y > (y[:, :22].mean() + y[:, -22:].mean()) / 2).sum(axis=1)


def collect(folder, writer):
    data = json.loads((folder / "report.json").read_bytes())
    assert "UHD Graphics 770" in data["gpu"]
    assert not data["errors"], data["errors"]
    assert set(data["rooms"]) == {"study", "overview", "lounge", "lounge-turn"}
    print(folder.name, len(data["warnings"]), "shader warnings")
    for name, result in data["rooms"].items():
        samples = result["samples"][16:]
        assert len(samples) == 64
        ms = np.array([s["ms"] for s in samples])
        keep = np.array([s["keep"] for s in samples])
        assert (ms > 0).all() and (keep.reshape(-1, 4).sum(axis=1) == 2).all()
        yaws = np.array([s["yaw"] for s in samples])
        if name.endswith("turn"):
            assert np.ptp(yaws) > 0.07
        a, b = ms[~keep], ms[keep]
        diff = (b - a).reshape(-1, 2).mean(axis=1)
        print(
            folder.name,
            name,
            *result["size"],
            *[
                f"{x:.2f}"
                for x in [
                    np.median(a),
                    np.median(b),
                    np.sort(a)[30],
                    np.sort(b)[30],
                    np.median(diff),
                    np.ptp(yaws),
                ]
            ],
        )
        for sample in samples:
            writer.writerow(
                [
                    data["quality"],
                    name,
                    sample["index"] - 16,
                    "wall" if sample["keep"] else "before",
                    round(sample["ms"], 6),
                    round(sample["yaw"], 5),
                ]
            )
    for choice in ("before", "after"):
        err = np.abs(wall(folder / f"lounge-{choice}.png") - wall(folder / "reference.png"))
        print(choice, np.quantile(err, [0.5, 0.9]))


if __name__ == "__main__":
    with Path(sys.argv[1]).open("w", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(["quality", "room", "index", "material", "gpu_ms", "yaw_rad"])
        for name in sys.argv[2:]:
            collect(Path(name), writer)
