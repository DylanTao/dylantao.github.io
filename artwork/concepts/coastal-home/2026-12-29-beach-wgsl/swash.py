import base64
import csv
import json
import os
from pathlib import Path

import numpy as np

root = Path(os.environ["LAB"])
rows = []
for light in ("winter", "solar"):
    folder = root / light

    def read(k, folder=folder):
        return np.fromfile(folder / k, "<f2").reshape(-1, 4).astype(float)

    original = read("swap-approach/captures/0-first.hdr")
    old_ref = read("swap-approach/captures/0-reference.hdr")
    same = read("raw-approach/captures/0.hdr")
    fixed = read("swap-approach/captures/0-reordered.hdr")
    gpu = read("sw1/approach0-0.bin")
    old = read("r1/approach0-0.bin")
    group = read("r1/approach0-1.bin")[:, 3]
    depth = np.fromfile(folder / "depth" / "approach0-1.bin", "<f4").reshape(-1, 2)
    z = np.fromfile(folder / "raw-approach" / "captures" / "0.depth", "<f4")
    raw = json.loads((folder / "raw-approach" / "captures" / "0.json").read_text())
    reference = np.frombuffer(base64.b64decode(raw["images"][0]), "<f2").reshape(-1, 4)
    mask = np.isin(group, [4, 5]) & (abs(z - depth[:, 0]) <= 1 / 16777215)
    frozen = mask & (same == reference).all(1)
    assert np.array_equal(group, read("sw1/approach0-1.bin")[:, 3])
    assert np.array_equal(gpu[~np.isin(group, [4, 5])], old[~np.isin(group, [4, 5])])
    composite = original.copy()
    composite[frozen] = gpu[frozen]
    for coverage, eligible in [
        ("depth", mask),
        ("frozen", frozen),
        ("full", np.ones_like(mask)),
    ]:
        for name, a, b in [
            ("first_reference", original, old_ref),
            ("first_raw", original, same),
            ("gpu_delta", gpu, old),
            ("old_gl_wg", original, old),
            ("wet_gl_wg", fixed, gpu),
            ("wet_composite", fixed, composite),
        ]:
            if coverage == "full" and name not in {
                "first_raw",
                "first_reference",
                "wet_composite",
            }:
                continue
            d = abs(a[eligible, :3] - b[eligible, :3]).max(1)
            row = [
                light,
                coverage,
                name,
                int(eligible.sum()),
                int((d > 0).sum()),
                int((d > 1 / 1024).sum()),
                float(d.max()),
            ]
            print(row)
            rows.append(row)
with (root / "tables" / "swash.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["light", "mask", "trial", "samples", "any", "over_1_1024", "peak"])
    w.writerows(rows)
