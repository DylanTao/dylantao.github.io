"""Read the two Intel comparisons. Report pixel equality as well as pass timing."""

import csv
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def series(root, writer):
    data = json.loads((root / "report.json").read_bytes())
    assert not data["errors"] and data["quality"] == "low" and "UHD Graphics 770" in data["gpu"]
    assert set(data["rooms"]) == {"lounge", "lounge-turn", "study", "overview"}
    for room, run in data["rooms"].items():
        v = run["samples"][16:]
        assert len(v) == 64 and run["size"] == [1024, 650]
        old = np.array([s["ms"] for s in v if not s["keep"]])
        new = np.array([s["ms"] for s in v if s["keep"]])
        assert len(old) == len(new) == 32 and min(old) > 0 and min(new) > 0
        assert all(sum(s["keep"] for s in v[i : i + 4]) == 2 for i in range(0, 64, 4))
        delta = (new - old).reshape(-1, 2).mean(axis=1)
        if room == "lounge-turn":
            assert np.ptp([s["yaw"] for s in v]) > 0.07
        else:
            control = np.array(Image.open(root / f"{room}-before.png").convert("RGB"))
            for suffix in ["after", "repeat"]:
                image = np.array(Image.open(root / f"{room}-{suffix}.png").convert("RGB"))
                assert np.array_equal(image, control), (room, suffix, np.count_nonzero(control != image))
        print(
            root.name,
            room,
            *(
                f"{x:.2f}"
                for x in [
                    np.median(old),
                    np.median(new),
                    np.sort(old)[30],
                    np.sort(new)[30],
                    np.median(delta),
                ]
            ),
            sum(delta < 0),
        )
        for s in v:
            writer.writerow(
                [
                    root.name,
                    room,
                    s["index"] - 16,
                    "early" if s["keep"] else "current",
                    round(s["ms"], 6),
                    round(s["yaw"], 5),
                ]
            )


with Path(sys.argv[1]).open("w", newline="") as stream:
    writer = csv.writer(stream, lineterminator="\n")
    writer.writerow(["run", "view", "frame", "lookup", "gpu_ms", "yaw_rad"])
    for folder in sys.argv[2:]:
        series(Path(folder), writer)
