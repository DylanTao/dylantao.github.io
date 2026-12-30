"""Read two spring approaches from separate contexts and check the compiled fit."""

import base64
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np


def load(folder, name):
    return json.loads((folder / (name + ".json")).read_text(encoding="utf8"))


def delta(first, second):
    assert len(first) == len(second) == 384 * 384 * 8
    a, b = [
        np.frombuffer(data, "<f2").reshape(-1, 4).astype(float)
        for data in (first, second)
    ]
    assert np.isfinite(a).all() and np.isfinite(b).all()
    diff = np.abs(a - b).max(axis=1)
    return [int((diff > 0).sum()), int((diff > 1 / 1024).sum()), float(diff.max())]


def compare(folder, how):
    paths = [folder / p / "captures" for p in ("early", how)]
    metas = [load(p, "frames") for p in paths]
    assert metas[0]["hashes"] == metas[1]["hashes"]
    for k in ["shadow-cache.mjs", "controller.mjs"]:
        print(k, metas[0]["hashes"][k])
    records = []
    for j, i in enumerate(["0", "2", "7", "8", "9"]):
        snapshots = [load(p, i) for p in paths]
        frames = [meta["data"][j] for meta in metas]
        assert all(frame["frame"] == 48 + 14 * j for frame in frames)
        fields = ["seconds", "phase", "eye", "clip", "back", "proj"]
        pose_match = all(
            np.array_equal(*(np.asarray(frame[k], "<f4") for frame in frames))
            for k in fields
        )
        pose_gap = max(
            float(np.max(np.abs(np.asarray(frames[0][k]) - np.asarray(frames[1][k]))))
            for k in fields
        )
        atlas = "directionalShadowMap[0]"
        same_map = snapshots[0]["maps"][atlas] == snapshots[1]["maps"][atlas]
        offsets = []
        for item in snapshots:
            assert item["triangles"] == 207766 and item["calls"] == 8
            assert item["images"][0] == item["images"][-1]
            u = item["draws"][0]["uniforms"]
            matrix = u["directionalShadowMatrix[0]"]
            extent = 0.5 / np.linalg.norm(matrix[::4][:3])
            far = 0.1 + 1 / np.linalg.norm(matrix[2::4][:3])
            normal = u["directionalLightShadows[0].shadowNormalBias"]
            depth = u["directionalLightShadows[0].shadowBias"]
            assert math.isclose(normal, 5 * extent / 2048 + 0.03, rel_tol=1e-5)
            assert math.isclose(depth, -0.004 / far, rel_tol=1e-5)
            offsets.extend(
                [round(item["fit"]["elapsed"]), item["fit"]["extent"], round(extent, 4)]
            )
        a = delta(*(base64.b64decode(s["images"][0]) for s in snapshots))
        b = delta(*((p / (i + ".hdr")).read_bytes() for p in paths))
        records.append(
            [
                how,
                i,
                frames[0]["frame"],
                *offsets,
                *a,
                *b,
                int(pose_match),
                pose_gap,
                int(same_map),
            ]
        )
        print(records[-1])
    assert all(r[3] > 600 > r[6] for r in records[1:])
    return records


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    modes = [m for m in sys.argv[2:] if m != "--diagnostic"]
    assert modes and all(m in {"late", "pin2", "pin3"} for m in modes)
    records = [r for mode in modes for r in compare(folder, mode)]
    with (folder / ("april-" + "-".join(modes) + ".csv")).open("w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(
            [
                "pass",
                "pose",
                "frame",
                "early_ms",
                "early_fit_m",
                "early_bound_m",
                "late_ms",
                "late_fit_m",
                "late_bound_m",
                "stone_changed",
                "stone_over",
                "stone_peak",
                "mirror_changed",
                "mirror_over",
                "mirror_peak",
                "same_pose_f32",
                "pose_gap",
                "same_atlas",
            ]
        )
        w.writerows(records)
    assert records
    for row in records:
        if row[0] == "pin2" or (row[-1] and row[-3]):
            assert row[-3] and row[5] == row[8], row
            assert row[9] == row[12] == 0, row
    if "--diagnostic" not in sys.argv:
        assert all(r[9] == r[12] == 0 and r[-3] for r in records)
