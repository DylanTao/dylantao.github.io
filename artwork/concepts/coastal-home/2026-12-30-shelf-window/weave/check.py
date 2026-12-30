"""Full CPU generation, then late-layer reference comparison."""

from pathlib import Path
import sys, json, hashlib
import numpy as np
from weave import projected, shade, compose, noise, gpu_hash, hash2

root, archive, pred = map(Path, sys.argv[1:4])
d, u, g = projected(root)
cap = root / "2026-12-30-glass-final/live2/captures"
hits = np.stack((g["tri"], g["index"]), 1)
if "--hits" in sys.argv:
    Path(sys.argv[sys.argv.index("--hits") + 1]).write_text(json.dumps(hits.tolist()))
    raise SystemExit


def read(file):
    return np.fromfile(file, "<f4").reshape(-1, 4).astype(float)


def diff(a, b):
    rgb = np.abs(a - b)
    peak = rgb.max(1)
    assert np.isfinite(peak).all()
    return dict(count=len(peak), peak=float(peak.max()), over=int((peak > 1 / 1024).sum()))


def sha(b):
    return hashlib.sha256(b).hexdigest()


assert np.array_equal(np.fromfile(pred / "ids.bin", "<u4"), d["mainAddresses"])
parts = {mode: shade(archive, d, u, g, mode) for mode in ("physical", "blocked", "flat", "numpy")}
sel, count = np.unique(g["index"], return_counts=True)
assert len(sel) == 128 and count.max() == 3 and count.sum() == 376
indices, alpha, tint = parts["physical"]
assert all(np.array_equal(x, y) for x, y in zip(parts["physical"], shade(archive, d, u, g)))
src = {k: read(pred / (k + ".bin")) for k in ("on", "off")}
predictions = {k: compose(src[k], parts["physical"]) for k in src}
result = dict(
    fragments=len(indices),
    covered=len(sel),
    maxLayers=int(count.max()),
    fragmentHits=sha(hits.astype("<u4").tobytes()),
    source=sha(tint.astype("<f4").tobytes()),
    shader=sha(d["lateInputs"]["5"]["shaders"][1].encode()),
    modes={},
)
if "--probe" in sys.argv:
    hardware = read(Path(sys.argv[sys.argv.index("--probe") + 1]) / "rows.bin")
    assert hardware.shape == (376, 4)
    uv = g["fabric"] / [0.07, 0.21] + [3, 11]
    result["diagnostic"] = dict(
        alphaDifference=diff(alpha[:, None], hardware[:, :1]),
        coarseDifference=diff(noise(uv, gpu_hash)[:, None], hardware[:, 1:2]),
        rawCoarseDifference=diff(noise(uv, hash2)[:, None], hardware[:, 1:2]),
    )
    assert not result["diagnostic"]["alphaDifference"]["over"]
    assert not result["diagnostic"]["coarseDifference"]["over"]

# The measured backgrounds for the isolation comparison enter only here.
later = {}
for tag, name in [("on", "Lit"), ("off", "Dark")]:
    prior = read(cap / f"0-late{name}4.bin")
    truth = read(cap / f"0-late{name}5.bin")
    later[tag] = truth
    assert np.array_equal(np.flatnonzero((truth != prior).any(1)), sel)
    assert np.array_equal(prior[:, 3], truth[:, 3])
    predicted = predictions[tag]
    isolated = compose(prior, parts["physical"])
    controls = {k: diff(compose(prior, l)[sel], truth[sel]) for k, l in parts.items() if k != "physical"}
    controls["noCurtain"] = diff(prior[sel], truth[sel])
    entry = dict(
        isolated=diff(isolated[sel], truth[sel]),
        chained=diff(predicted[sel], truth[sel]),
        allAddresses=diff(predicted, truth),
        controls=controls,
        predicted=sha(predicted.astype("<f4").tobytes()),
    )
    assert not any(entry[k]["over"] for k in ("isolated", "chained", "allAddresses"))
    assert controls["noCurtain"]["over"] == 128 and controls["blocked"]["over"] == 128
    assert controls["numpy"]["over"] == 6
    result["modes"][tag] = entry
result["delta"] = diff(predictions["on"] - predictions["off"], later["on"] - later["off"])
assert result["delta"]["over"] == 0
print(json.dumps(result, indent=2))
if "--record" in sys.argv:
    Path("result.json").write_text(json.dumps(result, indent=2) + "\n")
if "--check" in sys.argv:
    saved = json.loads(Path(__file__).with_name("result.json").read_text())
    if "diagnostic" not in result:
        saved.pop("diagnostic")
    assert saved == result
