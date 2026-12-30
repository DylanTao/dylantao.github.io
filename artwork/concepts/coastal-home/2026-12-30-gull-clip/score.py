from pathlib import Path
import numpy as np, json, sys, hashlib

p, r = map(Path, sys.argv[1:3])
idx = np.fromfile(p / "0-idx166.bin", "<u4").reshape(-1, 3)
sel = idx[[1399, 4243]].flatten()
n = 2494


def get(k):
    return np.fromfile(r / (k + ".bin"), "<f4")


x = get("stagesGL").reshape(n, 5, 4)
clip = get("shortGL").reshape(n, 4)


def wg(k):
    return get(k).reshape(2, -1, 4)[:, :n].transpose(1, 0, 2)


y = np.concatenate([wg(k) for k in ["start", "middle", "clip"]], 1)
assert np.isfinite(x).all() and np.isfinite(y).all()


def metric(a, b):
    diff = abs(a - b)
    return dict(
        vertices=int(np.any(diff > 0, 1).sum()),
        max=float(diff.max()),
        six=int(np.any(diff[sel] > 0, 1).sum()),
        byElement=(diff > 0).sum(0).tolist(),
        maxSix=diff[sel].max(0).tolist(),
    )


report = dict()
report["selfGL"] = metric(x[:, 4], clip)
for i, k in enumerate(["bind", "skin", "local", "view", "clip"]):
    report[k] = metric(x[:, i, : 3 if k == "local" else 4], y[:, i, : 3 if k == "local" else 4])
import base64

rig = json.loads((Path(sys.argv[3]) / "normal" / "rig.json").read_text())["166"]
attr = np.frombuffer(base64.b64decode(rig["attributes"]), "<f4").reshape(n, 3, 4)
palette = np.frombuffer(base64.b64decode(rig["matrices"]), "<f4").reshape(-1, 4, 4)
joint = attr[:, 1].astype(int)
w = attr[:, 2, :]

selerr = (x[:, 1] != y[:, 1]).any(1)


def fma(a, b, c):
    return (a.astype(float) * b.astype(float) + c.astype(float)).astype("f4")


a = palette[0, 0] * attr[:, 0, :1]
for j in range(1, 4):
    a = fma(palette[0, j], attr[:, 0, j : j + 1], a)
assert np.array_equal(a, x[:, 0]) and np.array_equal(a, y[:, 0])
m = palette[joint + 2]
pw = a[:, None, :, None]
weight = w[:, :, None]
fused = m[:, :, 0] * pw[:, :, 0]
for i in range(1, 4):
    fused = fma(m[:, :, i], pw[:, :, i], fused)

# Round at the product or the sum. All inputs come from the bind and bone data.
report["weights"] = {int(i): int(c) for i, c in zip(*np.unique((w > 0).sum(1), return_counts=True))}
report["twoJointDifferences"] = int((selerr & ((w > 0).sum(1) == 2)).sum())
separate = fused[:, 0] * weight[:, 0] + fused[:, 1] * weight[:, 1]
first = fma(fused[:, 0], weight[:, 0], fused[:, 1] * weight[:, 1])
second = fma(fused[:, 1], weight[:, 1], fused[:, 0] * weight[:, 0])
assert (w[:, 2:] == 0).all()
for k, v in [("roundBoth", separate), ("fuseFirst", first), ("fuseSecond", second)]:
    report[k] = dict(GL=metric(x[:, 1], v), WGSL=metric(y[:, 1], v))
assert np.array_equal(first, x[:, 1]) and np.array_equal(separate, y[:, 1])
report["detail"] = [
    dict(
        vertex=int(i),
        GL=clip[i].tolist(),
        WGSL=y[i, 4].tolist(),
        depthGL=float((clip[i, 2] + clip[i, 3]) * np.float32(0.5) / clip[i, 3]),
        depthWGSL=float(y[i, 5, 2] / y[i, 5, 3]),
    )
    for i in sel
]
report["hashes"] = {file.name: hashlib.sha256(file.read_bytes()).hexdigest() for file in sorted(r.glob("*.bin"))}
report["weights"] = {str(k): v for k, v in report["weights"].items()}
out = Path(__file__).with_name("result.json")
if "--record" in sys.argv:
    out.write_text(json.dumps(report, indent=2) + "\n")
else:
    assert json.loads(out.read_text()) == report
