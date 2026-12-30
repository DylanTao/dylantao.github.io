"""One isolated 640x360 rear substrate. Score original linear controls without fitting."""
import csv
import json
from pathlib import Path
import sys

import numpy as np

p = Path(sys.argv[1])
manifest = json.loads((p / "frames.json").read_text())
assert not manifest["errors"]
frame, = manifest["data"]
assert (frame["w"], frame["h"]) == (640, 360)
checks = [x for x in frame["passChecks"] if not x["unscoped"]]
assert len(checks) == 104 and all(not x["changed"] for x in checks)
draw = frame["draws"]
lamp, = [i for i, d in enumerate(draw) if d["lamp"]]
s = frame["surface"]
assert s["values"]["metalness"] == 0 and np.all(np.array(s["attrs"]["color"]) == 1)
assert s["values"]["installActive"] == 1
gate = 1 / 1024

def read(key):
    a = np.fromfile(p / f"0-{key}.bin", "<f4")
    assert np.isfinite(a).all()
    return a

def vec(key):
    return read(key).reshape(-1, 4)

for a, b in [("fullZ","darkZ"), ("full","both"), ("full","return"), ("full","restored"), ("dark","blackAgain"), ("blackOpaqueMip0","sampleEndMip0")]:
    assert np.array_equal(read(a), read(b)), a
for key, other in [("both","return"), ("black","blackAgain")]:
    for stage in ["OpaqueMip", "Mip"]:
        for i in range(10):
            assert np.array_equal(read(key+stage+str(i)), read(other+stage+str(i)))
impact = np.max(abs(read("fields").reshape(-1, 40)[:, 32:36] - vec("without")), axis=1)
assert (impact > gate).sum() >= 100

def isolate(key):
    return np.stack([4 * vec(f"{key}{q}Mip0") for q in range(4)], 1)

gl = isolate("sampleIds")[:, :, 0] - 1
wg = 4 * vec("identity") - 1
assert np.array_equal(gl, np.rint(gl)) and np.array_equal(wg, np.rint(wg))
gl, wg = gl.astype(int), wg.astype(int)
visible = wg == lamp
strip = visible.any(1)
assert strip.sum() == 259 and np.array_equal(gl[strip], wg[strip])
assert np.array_equal(gl == lamp, visible)
effect = (vec("blackOpaqueMip0") != vec("bothOpaqueMip0")).any(1)
assert np.array_equal(effect, strip)
print("lit glass changed", int((impact > gate).sum()), "out of", len(impact))
print("nonmatching IDs on strip / outside", (gl[strip] != wg[strip]).sum(), (gl[~strip] != wg[~strip]).sum())
dark = isolate("sample32q")[:, :, :3]
stored = isolate("sample16q")[:, :, :3]
trunc = dark.astype("f2")
trunc = np.where(trunc > dark, np.nextafter(trunc, np.float16(-np.inf)), trunc)
assert np.array_equal(stored, trunc)
with (p / "materials.csv").open("w", newline="") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow("draw material samples pixels".split())
    for i in np.unique(wg[strip]):
        assert i >= 0
        component = wg[strip] == i
        writer.writerow([i, draw[i]["name"], int(component.sum()), int(component.any(1).sum())])

def report(label, result, ref):
    errors = abs(result - ref).max(axis=-1)
    row = [label, int(errors.size), int((errors > gate).sum()), float(errors.mean()), float(np.max(errors))]
    rows.append(row)
    print(*row)
    return row[2]

from support import other_line
secondary = other_line(frame, lamp, read("xyz" + str(draw[lamp]["id"])).reshape(-1,3), visible)
rows = []
for mode in ["Direct", "Stable", "DirectPlus"]:
    candidate = 4 * np.stack([vec("line"+mode.removesuffix("Plus")+str(i)) for i in range(3)], axis=-1)
    if mode.endswith("Plus"):
        candidate = candidate + secondary
    assert not candidate[~visible].any()
    print(mode, "target and predicted per-channel range")
    for case in [dark[visible], candidate[visible]]:
        print(case.min(axis=0), case.max(axis=0))
    report(mode + "_all_samples", candidate[visible], dark[visible])
    for name, subset in [("nonzero", visible & candidate.any(2)), ("zero", visible & ~candidate.any(2))]:
        if subset.any(): report(mode + "_" + name, candidate[subset], dark[subset])
    full = visible.all(1)
    report(mode + "_full_pixels", candidate[full].mean(1), vec("blackOpaqueMip0")[full, :3])
    report(mode + "_strip_only", candidate[strip].mean(1), (dark * visible[:, :, None])[strip].mean(1))

with (p / "errors.csv").open("w", newline="") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(["check", "count", "above_1_over_1024", "mean_abs_max", "peak"])
    writer.writerows(rows)
if "--strict" in sys.argv and any(x[2] for x in rows):
    raise SystemExit("Independent line contribution alone fails the original 1/1024 substrate bound.")
