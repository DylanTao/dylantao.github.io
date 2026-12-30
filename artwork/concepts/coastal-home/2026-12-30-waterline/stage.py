"""Compare all vertices against the native arithmetic and localize the baseline ownership failure."""
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

native, replay, probe = map(Path, sys.argv[1:])
cam = json.loads((native / "inputs.json").read_bytes())
w, h = cam["w"], cam["h"]
cfg = json.loads((native / "ocean.json").read_bytes())
xyz = np.fromfile(native / "ocean-vertices", "<f4").reshape(-1, 3)
ids = np.fromfile(native / "ocean-indices", "<u2").reshape(-1, 3)
n = len(xyz)
assert n == 25921 and ids.shape == (51200, 3)
hashes = {}


def read(name, *dims):
    raw = (probe / name).read_bytes()
    hashes[name] = sha256(raw).hexdigest()
    data = np.frombuffer(raw, "<f4").reshape(*dims)
    assert np.isfinite(data).all(), name
    return data


def diff(x, y):
    return dict(vertices=int((x != y).any(-1).sum()), max=float(np.max(abs(x - y))))


control = read("gl-short", n, 4)
gl = read("gl-main", n, 5, 4).transpose(1, 0, 2)
wg = np.concatenate((read("wg-wave", 2, n, 4), read("wg-local", 2, n, 4), read("wg-clip", 2, n, 4)[1:]))
bands = read("gl-bands", 10, n, 2, 4).transpose(2, 0, 1, 3)
gpu = read("wg-bands", 2, 10, n, 4)
assert np.all(wg[2, :, 3] == 1) and np.all(gl[2, :, 3] == 1)
assert np.all(bands[1, :, :, 3] == 1) and np.all(gpu[1, :, :, 3] == 1)
labels = ["waveWeight", "shore", "local", "eye", "clip"]
report = {k: diff(a, b) for k, a, b in zip(labels, gl, wg)}
report["displacement"] = diff(gl[0, :, :3], wg[0, :, :3])
report["surfWeight"] = diff(gl[0, :, 3:], wg[0, :, 3:])
report["clipAndSurfWeight"] = int(np.count_nonzero((gl[-1] != wg[-1]).any(-1) & (gl[0, :, 3] != wg[0, :, 3])))
report["shortControl"] = diff(control, gl[-1])
report["wgControl"] = diff(read("wg-local", 2, n, 4)[1], read("wg-clip", 2, n, 4)[0])
report["glSumControl"] = diff(bands[1, -1, :, :3], gl[0, :, :3])
report["wgSumControl"] = diff(gpu[1, -1, :, :3], wg[0, :, :3])
report["waves"] = [
    dict(parameterDiffs=(bands[0, k] != gpu[0, k]).sum(axis=0).tolist(), sum=diff(bands[1, k], gpu[1, k]))
    for k in range(10)
]
report["sha256"] = hashes


# Start with the captured spectrum and the original grid. Estimate fused products in
# binary64, rounding at the indicated boundaries. No stage readback enters this model.
def f(a):
    return np.asarray(a, dtype="f4").astype("f8")


def model(fused):
    a = np.array(cfg["oceanWaveA"]).reshape(10, 4)
    b = np.array(cfg["oceanWaveB"]).reshape(10, 4)
    x, z = a[:, 0], a[:, 1]
    u, v = cfg["oceanWindTurn"]
    tx = f(f(x*u) + (z*v if fused else f(z*v)))
    tz = f((z*u if fused else f(z*u)) - f(x*v))
    d = np.where(b[:, 3, None] > .5, np.c_[tx, tz], a[:, :2])
    px, pz = xyz[:, 0].astype("f8"), xyz[:, 2].astype("f8")
    dp = f(f(d[:, 0, None] * px) + d[:, 1, None] * pz)
    t = f(b[:, 1, None] * cfg["pacificTime"])
    kdp = a[:, 2, None] * dp
    phase = f(f((kdp if fused else f(kdp)) - t) + b[:, 2, None])

    def compare(parameters):
        return dict(direction=int((parameters[:, :, :2] != d[:, None]).any(-1).sum()),
                    phase=int((parameters[:, :, 3] != phase).sum()))

    return dict(webgl=compare(bands[0]), webgpu=compare(gpu[0]))


report["modelErrors"] = dict(samples=10*n, fused=model(True), separate=model(False))
gi = np.fromfile(native / "1-gl-id", "u1")
wi = np.fromfile(replay / "1-gpu-id", "u1")
assert gi.size == wi.size == w*h


# Diagnostic only. Identify the projected front-facing triangles spanning each
# failed sample centre, without modelling implementation-specific subpixel snaps.
def coverage(c, x, y):
    ndc = c[:, :2].astype("f8") / c[:, 3:4]
    pixel = (ndc + 1) * [w*.5, h*.5]
    d = pixel[ids] - [x+.5, y+.5]
    a, b = d, np.roll(d, -1, axis=1)
    edge = a[:, :, 0] * b[:, :, 1] - a[:, :, 1] * b[:, :, 0]
    return ids[(edge >= 0).all(axis=1) & (c[:, 3][ids] > 0).all(axis=1)]


problems = []
for off in np.flatnonzero(gi != wi):
    x, y = int(off % w), int(off // w)
    a, b = coverage(control, x, y), coverage(wg[-1], x, y)
    impact = [
        dict(vertex=int(i), xyz=xyz[i].tolist(), stageDiffs=(wg[:, i] - gl[:, i]).tolist())
        for i in np.unique(np.r_[a, b])
    ]
    problems.append(dict(pixel=[x, y], owners=[int(gi[off]), int(wi[off])], gl=a.tolist(), wg=b.tolist(), impact=impact))
report["baselineSites"] = problems
print(json.dumps(report, indent=2))
assert not any(v["vertices"] for k, v in report.items() if k.endswith("Control")), "instrumentation changed a stage"
