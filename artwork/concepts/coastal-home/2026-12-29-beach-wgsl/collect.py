"""Collect per-draw, native intervention and moving-water results from the external lab."""

import base64
import csv
import json
import os
from pathlib import Path

import numpy as np

root = Path(os.environ["LAB"])
out = root / "tables"
out.mkdir()
groups = ["foundation", "mainland", "ceiling", "beach", "tideline", "glass"]
tables = {k: [] for k in ("compare", "groups", "frozen", "shores", "waves")}
run = os.environ["RUN"]


def image(buf):
    data = np.frombuffer(buf, "<f2").reshape(384 * 384, 4).astype(float)
    assert np.isfinite(data).all()
    return data


def diff(a, b):
    delta = abs(a[:, :3] - b[:, :3]).max(1)
    return {
        "any": int(np.sum(delta > 0)),
        "over_1_1024": int(np.sum(delta > 1 / 1024)),
        "peak": float(delta.max(initial=0)),
    }


for light in ("winter", "solar"):
    folder = root / light
    for table in ("compare", "frozen"):
        with (folder / run / (table + ".csv")).open(newline="") as f:
            tables[table].extend(dict(light=light, **r) for r in csv.DictReader(f))
    for trial, sub in [
        ("live", "water-test"),
        ("paired", "water-paired"),
        ("frozen", "frozen/water-test"),
    ]:
        with (folder / sub / "waves.csv").open(newline="") as f:
            tables["waves"].extend(
                dict(light=light, trial=trial, **r) for r in csv.DictReader(f)
            )
    for group, ids in (("approach", [0, 2, 7]), ("crossing", [0, 16])):
        raw, swap = [
            folder / (prefix + group) / "captures" for prefix in ("raw-", "swap-")
        ]
        frames, swaps = [
            json.loads((f / "frames.json").read_text())["data"] for f in (raw, swap)
        ]
        for pos, i in enumerate(ids):
            key = group + str(i)
            record = json.loads((raw / f"{i}.json").read_text())
            assert record["calls"] == 11 and record["triangles"] == 225810
            assert record["images"][0] == record["images"][-1]
            gl, labels = [image(base64.b64decode(a)) for a in record["images"][:2]]
            gpu, ownership, ctrl, well = [
                image((folder / run / f"{key}-{j}.bin").read_bytes())
                for j in (0, 1, 3, 4)
            ]
            assert np.array_equal(labels[:, 3], ownership[:, 3])
            assert np.array_equal(gl[:, 3], gpu[:, 3])
            assert set(np.unique(labels[:, 3])) <= set(range(7))
            for j, name in enumerate(groups):
                mask = labels[:, 3] == j + 1
                tables["groups"].append(
                    dict(
                        light=light,
                        camera=key,
                        group=name,
                        covered=int(mask.sum()),
                        **diff(gl[mask], gpu[mask]),
                        control_any=diff(gpu[mask], ctrl[mask])["any"],
                        well_off_any=diff(gpu[mask], well[mask])["any"],
                    )
                )

            def read(tag, swap=swap, i=i):
                return image((swap / f"{i}-{tag}.hdr").read_bytes())

            first = read("first")
            assert np.array_equal(first, read("repeat"))
            for tag in ("dry", "reordered"):
                tables["shores"].append(
                    dict(
                        light=light,
                        camera=key,
                        trial=tag,
                        raw_frame=frames[pos]["frame"],
                        swap_frame=swaps[pos]["frame"],
                        **diff(first, read(tag)),
                    )
                )
for name, rows in tables.items():
    with (out / (name + ".csv")).open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
