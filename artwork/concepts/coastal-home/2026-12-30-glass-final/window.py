"""Trace the shelf light difference through transparent layers after transmission.
A frozen camera and a fixed exposure are required. No capture colors set the attenuation.
"""

from pathlib import Path
import numpy as np
import sys, json

folder = Path(sys.argv[1])
root = folder / "2026-12-30-glass-final/live2/captures"
pred = Path(sys.argv[2])
d = json.loads((root / "frames.json").read_text())["data"][0]
front = np.fromfile(folder / "2026-12-30-shelf-front/fields.bin", "<f").reshape(-1, 40)
ids = np.fromfile(pred / "ids.bin", "<u4")
assert len(ids) == 1718 and np.array_equal(ids, d["mainAddresses"])
assert np.array_equal(ids, front[:, 1] + 640 * front[:, 2])
assert (d["w"], d["h"]) == (640, 360)
coords = np.column_stack((ids % 640, ids // 640)) + 0.5
threshold = 1 / 1024


def normalize(x):
    return x / np.linalg.norm(x, axis=-1, keepdims=True)


def dot(x, y):
    return np.sum(x * y, axis=-1)


def cross(x, y):
    return x[..., 0] * y[..., 1] - x[..., 1] * y[..., 0]


def mat(m):
    return np.reshape(m, (4, 4))


def affine(x, m):
    return x @ m[:3, :3] + m[3, :3]


def panes(i):
    """Project the delivered mesh and intersect a pixel-centre ray with each visible face."""
    c = d["lateInputs"][str(i)]
    v = c["values"]
    assert c["start"] == 0 and c["count"] is None and c["group"] is None
    base = root / f"0-later{i}-"

    def attr(n):
        return np.fromfile(str(base) + n + ".bin", "<f").reshape(-1, c["attributes"][n]).astype(float)

    faces = np.fromfile(str(base) + "idx.bin", "<u4").reshape(-1, 3)
    model = mat(v["modelViewMatrix"])
    winding = np.sign(np.linalg.det(model[:3, :3]))
    view = affine(attr("position"), model)
    n = normalize(attr("normal") @ np.reshape(v["normalMatrix"], (3, 3)))
    clip = np.c_[view, np.ones(len(view))] @ mat(v["projectionMatrix"])
    assert np.all(clip[:, 3] > 0)
    xy = (1 + clip[:, :2] / clip[:, 3, None]) * [320, 180]
    zfront = affine(front[:, 4:7], mat(v["viewMatrix"]))[:, 2]
    if i == 5:
        tangent = attr("sheerTangent") @ model[:3, :3]
        uv = attr("uv")
    hits = np.zeros(len(ids), int)
    out = np.ones(len(ids))
    for face in faces:
        a, b, e = xy[face]
        area = cross(b - a, e - a)
        if area == 0 or (c["side"] == 0 and area * winding < 0) or (c["side"] == 1 and area * winding > 0):
            continue
        corners = np.round(xy[face] * 256) / 256
        if np.any(corners.min(0) > coords.max(0)) or np.any(corners.max(0) < coords.min(0)):
            continue
        s, t, r = corners
        k = cross(t - s, r - s)
        if k == 0:
            continue
        l = cross(coords - s, r - s) / k
        h = cross(t - s, coords - s) / k
        sel = np.flatnonzero((l >= 0) & (h >= 0) & (l + h <= 1))
        if not len(sel):
            continue

        def weights(p):
            f = cross(p - a, e - a) / area
            g = cross(b - a, p - a) / area
            q = np.stack((1 - f - g, f, g), axis=1) / clip[face, 3]
            return q / q.sum(axis=1, keepdims=True)

        points = coords[sel]
        w = weights(points)
        pos = w @ view[face]
        normal = normalize(w @ n[face])
        assert np.all(pos[:, 2] > zfront[sel])
        ray = normalize(-pos)
        if i == 5:
            passRate = cloth(v, normal, ray, points, w, weights, uv[face], tangent[face], pos)
        else:
            cosine = np.clip(abs(dot(ray, normal)), 0, 1)
            passRate = np.clip(0.97 - 0.99 * (1 - cosine) ** 5, 0, 1)
        out[sel] *= passRate
        hits[sel] += 1
    return hits, out


def cloth(v, normal, ray, points, w, weights, uv, tangent, pos):
    yarn = v["sheerYarn"]
    T = w @ tangent
    T = normalize(T - normal * dot(normal, T)[:, None])
    B = np.cross(normal, T)
    side = np.abs(dot(ray, normal)) + 1e-4

    def gap(direction, width):
        return np.maximum(0, 1 - width * np.sqrt(1 + (dot(ray, direction) / side) ** 2))

    return gap(T, yarn[0]) * gap(B, yarn[1])


def image(p):
    return np.fromfile(p, "<f").reshape(-1, 4).astype(float)


def pred_delta():
    return (image(pred / "on.bin") - image(pred / "off.bin"))[:, :3]


def ref(name):
    return image(root / ("0-" + name + ".bin"))[:, :3]


def compare(x, y):
    diff = np.max(abs(x - y), axis=1)
    assert np.isfinite(diff).all()
    return {"over": int((diff > threshold).sum()), "peak": float(diff.max())}


# Keep the draw names and coverage assumptions local to this one camera.
layers = [5, 15, 16, 17, 18, 19, 20]
assert sorted(map(int, d["lateInputs"])) == layers
assert d["lateInputs"]["5"]["material"] == "coastal sheer voile"
assert all(d["lateInputs"][str(i)]["material"] == "facade low-iron glass" for i in layers[1:])
# Source RGB is premultiplied for glazing only. Both scale the destination by one minus coverage.
assert d["lateInputs"]["5"]["blend"] == [204, 205, 200, 201]
assert all(d["lateInputs"][str(i)]["blend"] == [201, 205, 200, 201] for i in layers[1:])
fields = {i: panes(i) for i in layers}
delta = pred_delta()


def response(omit):
    return delta * np.prod([a for i, (_, a) in fields.items() if i not in omit], axis=0)[:, None]


# Only now open the measured RGB arrays for scoring.
approx = delta.copy()
out = {"layers": {}, "controls": {}}
previous = [ref(n)[ids] for n in ("frontLit", "frontDark")]
assert all(np.array_equal(ref(a), ref(b)) for a, b in [("both", "return"), ("dark", "blackAgain")])
for i in range(21):
    pair = [ref(f"late{s}{i}") for s in ("Lit", "Dark")]
    truth = pair[0] - pair[1]
    hits, rate = fields.get(i, (np.zeros(len(ids), int), np.ones(len(ids))))
    approx *= rate[:, None]
    for actual, prior in zip(pair, previous):
        changed = (actual != prior).any(axis=1)
        assert np.array_equal(changed, hits > 0), i
    check = compare(approx, truth)
    assert check["over"] == 0, (i, check)
    if i in layers:
        out["layers"][i] = {"pixels": int((hits > 0).sum()), "maxFaces": int(hits.max()), **check}
    previous = pair
final = (ref("both") - ref("dark"))[ids]
assert np.array_equal(final, truth)
out["final"] = compare(approx, final)
out["pixels"] = len(ids)
out["litChange"] = compare(final, 0)
for label, value in [
    ("noCurtain", response([5])),
    ("noWindows", response(layers[1:])),
    ("noLateLayers", delta),
    ("noLamp", 0),
]:
    out["controls"][label] = compare(value, final)
assert out["final"]["over"] == 0 and all(v["over"] > 0 for v in out["controls"].values())
record = json.dumps(out, indent=2) + "\n"
if "--check" in sys.argv:
    assert json.loads(record) == json.loads(Path(__file__).with_suffix(".json").read_text())
print(record, end="")
