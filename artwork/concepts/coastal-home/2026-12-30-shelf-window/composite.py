"""Score both light settings through transmission, cloth and glazing.
Run the upstream geometry, program and coverage guards in the README first.
"""

from pathlib import Path
import sys, json
import numpy as np
from panes import panes
from weave import weave

root, archive, predicted = map(Path, sys.argv[1:4])
cap = root / "2026-12-30-glass-final/live2/captures"
frame = json.loads((cap / "frames.json").read_bytes())["data"][0]
indices = np.fromfile(predicted / "ids.bin", "<u4")
assert len(indices) == 1718 and np.array_equal(indices, frame["mainAddresses"])


def image(path):
    raw = np.fromfile(path, "<f").reshape(-1, 4).astype(float)
    assert np.isfinite(raw).all()
    return raw


def measured(key):
    return image(cap / ("0-" + key + ".bin"))


def errors(a, b):
    assert a.shape == b.shape == (1718, 4)
    diff = np.abs(a - b)
    assert np.isfinite(diff).all()
    return dict(failed=int(np.sum(diff.max(axis=1) > 1 / 1024)), peak=float(diff.max()))


# Use the transmitted color from glass-final/compare.py. Reuse the same
# layers at the two lamp settings. No native frame seeds the composition.
cloth = weave.build(root, archive)
layers = panes.prepare(cap)
backwards = panes.prepare(cap, omit_mirror=True)
states = {}
for mode in ("off", "on"):
    background = image(predicted / (mode + ".bin"))
    fabric = weave.compose(background, cloth)
    glazing = panes.compose(layers, fabric)
    staged = {i: (background if i < 5 else fabric if i < 15 else glazing[i]) for i in range(21)}
    controls = {
        "noCurtain": panes.compose(layers, background)[20],
        "noGlass": fabric,
        "noSky": panes.compose(layers, fabric, omit_sky=True)[20],
        "reversedDoor": panes.compose(backwards, fabric)[20],
    }
    states[mode] = (staged, controls)
out = {}
refs = {}
for mode, source, label, check in [("off", "dark", "Dark", "blackAgain"), ("on", "both", "Lit", "return")]:
    staged, controls = states[mode]
    truth = measured(source)[indices]
    assert np.array_equal(truth, measured(check)[indices])
    refs[mode] = truth
    stages = {}
    for i in range(21):
        capture = measured("late" + label + str(i))
        stages[i] = errors(staged[i], capture)
        if i == 20:
            assert np.array_equal(truth, capture)
    negative = {k: errors(v, truth) for k, v in controls.items()}
    assert all(v["failed"] > 0 for v in negative.values())
    out[mode] = dict(stages=stages, controls=negative, final=errors(staged[20], truth))
out["difference"] = errors(states["on"][0][20] - states["off"][0][20], refs["on"] - refs["off"])
out["count"] = len(indices)
out["passed"] = not out["difference"]["failed"] and all(
    not q["failed"] for i in states for q in out[i]["stages"].values()
)
record = json.dumps(out, indent=2) + "\n"
if "--check" in sys.argv:
    assert json.loads(record) == json.loads(Path(__file__).with_name("composite.json").read_bytes())
print(record, end="")
if not out["passed"]:
    raise SystemExit(1)
