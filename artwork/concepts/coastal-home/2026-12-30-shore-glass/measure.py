"""CPU comparisons for both low cameras, using uncompressed offscreen linear output."""

import csv
import json
from pathlib import Path
import sys

import numpy as np

root = Path(sys.argv[1])
manifest = json.loads((root / "frames.json").read_text())
assert not manifest["errors"]
rows = []
for i, frame in enumerate(manifest["data"]):
    w, h = frame["w"], frame["h"]
    n = w * h

    def load(key):
        a = np.fromfile(root / f"{i}-{key}.bin", "<f4").reshape(n, -1)
        assert np.isfinite(a).all()
        return a

    def compare(name, a, b, mask=None):
        assert a.shape == b.shape
        d = np.max(np.abs(a - b), axis=1)
        if mask is not None:
            d[~mask] = 0
        k = int(np.argmax(d))
        rows.append(
            [
                i,
                name,
                d.size if mask is None else int(mask.sum()),
                int((d > 0).sum()),
                int((d > 1 / 1024).sum()),
                float(d.max()),
                k % w,
                k // w,
            ]
        )
        return d

    full, depth = load("full"), load("fullZ")
    direct, ground = load("waveZ"), load("landZ")
    visible = (direct[:, 0] < 1) & (direct[:, 0] <= ground[:, 0])
    water = direct[:, 0] < 1
    gpu = load("computed")
    composed = load("both")
    before, after = load("after"), load("restored")
    compare("wait", full, before)
    compare("restore", full, after)
    compare("native_depth", depth, np.minimum(direct, ground))
    compare("water_mask", water.astype("f4")[:, None], gpu[:, 3:])
    compare("sheet", load("wave")[:, :3], gpu[:, :3], water)
    compare("exposed", load("wave")[:, :3], gpu[:, :3], visible)
    compare("through", full, composed)
    compare("through_above_water", full, composed, ~water)
    compare("through_after", before, composed)
    compare("repeat", composed, load("return"))
    black = load("black")
    gain = load("white") - black
    local = np.where(visible[:, None], black + gain * gpu, load("land"))
    prior = compare("local", full, local)
    compare("outside_swatch", gain, np.zeros_like(gain), ~water)
    for layer in ["both", "return", "after", "restored", "noDirect", "noRefracted"]:
        compare(layer + "_depth", depth, load(layer + "Z"))
    for layer in ["noDirect", "noRefracted"]:
        compare(layer, composed, load(layer))
        compare(layer + "_outside", composed, load(layer), ~water)
    for index in range(len(frame["objects"])):
        compare("omit" + str(index), load("omit" + str(index)), load("omitDark" + str(index)), ~water)
    print(i, frame["extent"], len(frame["objects"]))
with (root / "samples.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(["view", "test", "samples", "different", "over_1_1024", "peak", "x", "y"])
    writer.writerows(rows)
