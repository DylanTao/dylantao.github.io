"""Measure one native + WebGPU pair. Run with OUT and WORK from README."""

import csv
import json
import os
from pathlib import Path
import sys

import numpy as np

src = Path(os.environ["OUT"]) / "captures"
target = Path(os.environ["WORK"]) / sys.argv[1]
source = json.loads((src / "frames.json").read_text())
rows = []
details = []
assert not source["errors"]
for i, frame in enumerate(source["data"]):
    w, h = frame["w"], frame["h"]

    def load(key):
        kind = "<f2" if key in {"mirror", "first", "noFacade", "again"} else "<f4"
        return np.fromfile(src / f"{i}-{key}.bin", kind).reshape(-1, 1 if key.endswith("Z") else 4).astype("f4")

    def gpu(k):
        return np.memmap(target / f"{i}-{k}.bin", mode="r", dtype="<f4", shape=(w * h, 4, 4))

    def diff(name, a, b, active=None):
        assert a.shape == b.shape
        delta = np.abs(a - b).reshape(a.shape[0], -1).max(axis=1)
        if active is not None:
            delta[~active] = 0
        assert np.isfinite(delta).all()
        count = delta.size if active is None else int(active.sum())
        pos = int(np.argmax(delta))
        rows.append(
            [
                i,
                name,
                count,
                int((delta > 0).sum()),
                int((delta > 1 / 1024).sum()),
                float(delta.max()),
                pos % w,
                pos // w,
            ]
        )
        return delta

    z = load("waveZ")[:, 0]
    behind = load("landZ")[:, 0]
    complete = load("fullZ")[:, 0]
    water = z < 1
    visible = water & (z <= behind)
    exact = water & (z < behind)
    push = visible & (load("world")[:, 3] > 0.02)
    expected = load("full")[:, :3]
    land = load("land")[:, :3]
    wave = load("wave")[:, :3]
    base = load("black")[:, :3]
    gain = load("white")[:, :3] - base
    native = gpu("full")
    alternative = gpu("manual")
    assert np.isfinite(native).all()
    diff("native_return", wave, load("repeat")[:, :3])
    diff("native_return_z", z, load("repeatZ")[:, 0])
    diff("joined_z", complete, native[:, 2, 3])
    diff("merged_mask", visible.astype("f4"), native[:, 0, 3])
    diff("equal_z", (visible != exact).astype("f4"), np.zeros(w * h))
    diff("view_gain_outside", gain, np.zeros_like(gain), ~visible)
    diff("view_gain_ties", gain, np.zeros_like(gain), visible != exact)
    diff("constant_patch", load("swatch")[:, :3], base + gain * np.array([0.27, 0.64, 0.12], dtype="f4"))
    diff("specular", load("spec")[:, :3], native[:, 0, :3], visible)
    diff("direct_water", load("final")[:, :3], native[:, 1, :3], visible)
    diff("fogged_water", wave, native[:, 2, :3], visible)
    diff("runup", wave, native[:, 2, :3], push)
    manual = diff("integer_lookup", wave, alternative[:, 2, :3], visible)
    old = manual > 1 / 1024
    hit = load("hit")
    if old.any():
        yy = hit[old, 1] * frame["mh"] / hit[old, 3]
        assert np.max(np.abs(yy - np.rint(yy))) < 0.001
    diff("depth_only_gl", expected, np.where(visible[:, None], wave, land))
    diff("depth_only_gpu", expected, native[:, 2, :3])
    mixed = diff("layered", expected, native[:, 3, :3])
    diff("layered_water", expected, native[:, 3, :3], visible)
    diff("layered_gl", expected, np.where(visible[:, None], base + gain * wave, land))
    diff("sky_depth", native[:, 2, :3], gpu("flat")[:, 2, :3], visible)
    diff("no_reflection", native[:, 2, :3], gpu("off")[:, 2, :3], visible)
    row = {
        "frame": i,
        "width": w,
        "height": h,
        "water_only": int(water.sum()),
        "visible": int(visible.sum()),
        "runup": int(push.sum()),
        "integer_miss_rows": sorted(set(int(j // w) for j in np.where(old)[0])),
        "layered_misses": [[int(j % w), int(j // w)] for j in np.where(mixed > 1 / 1024)[0][:12]],
    }
    if "counts" in frame:
        assert len({tuple(entry) for entry in frame["counts"]}) == 1 and frame["tags"] > 0
        diff("mirror_return", load("first"), load("again"))
        diff("mirror_z_return", load("firstZ"), load("againZ"))
        diff("withheld_mirror_z", load("firstZ"), load("noFacadeZ"))
        diff("mirror_native", load("mirror"), load("first"))
        diff("mirror_native_z", load("mirrorZ"), load("firstZ"))
        diff("facade_colour", load("first"), load("noFacade"))
        diff("facade_water", gpu("first")[:, 2, :3], gpu("noFacade")[:, 2, :3], visible)
        diff("facade_runup", gpu("first")[:, 2, :3], gpu("noFacade")[:, 2, :3], push)
        diff("facade_end", gpu("first")[:, 3, :3], gpu("noFacade")[:, 3, :3])
        dark = load("noGlassBlack")[:, :3]
        trans = load("noGlassWhite")[:, :3] - dark
        dry = load("noGlassLand")[:, :3]
        ref = load("noGlass")[:, :3]
        diff("no_glass_z", load("noGlassZ")[:, 0], np.minimum(z, load("noGlassLandZ")[:, 0]))
        diff("no_glass_offwater", trans, np.zeros_like(trans), ~visible)
        diff("no_glass", ref, np.where(visible[:, None], dark + trans * native[:, 2, :3], dry))
        diff("no_glass_gl", ref, np.where(visible[:, None], dark + trans * wave, dry))
        row["tags"] = frame["tags"]
        row["draws"], row["triangles"] = frame["counts"][0]
    details.append(row)
    print(row)
with (target / "samples.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(["frame", "test", "samples", "different", "exceeds", "peak", "x", "y"])
    writer.writerows(rows)
(target / "details.json").write_text(json.dumps(details, indent=2) + "\n")
