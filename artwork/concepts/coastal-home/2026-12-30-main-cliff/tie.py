"""Locate the missed quads and compare two float32 evaluation orders."""
from pathlib import Path
import json, sys
import numpy as np

first, second, variants = map(Path, sys.argv[1:4])
report = json.loads((first / "score.json").read_bytes())["frames"][1]
view = json.loads((first / "1-camera.json").read_bytes())
probe = json.loads(variants.read_text(encoding="utf-8-sig").split("PROBE ", 1)[1])
assert report["failed"] == len(report["examples"]) == 8
points = np.array([e[:2] for e in report["examples"]])
quads = np.unique(points // 2 * 2, axis=0)
assert len(quads) == 2
owner, = set(e[2] for e in report["examples"])
draw, = [r for r in view["draws"] if r["id"] == owner]
xyz = np.fromfile(first / f"{owner}-position.bin", "<f4").reshape(-1, 3).astype(float)
faces = np.fromfile(first / f"{owner}-idx.bin", "<u4").reshape(-1, 3)
clip = np.c_[xyz, np.ones(len(xyz))] @ np.reshape(draw["mv"], (4, 4)) @ np.reshape(view["proj"], (4, 4))
xy = (clip[:,:2] / clip[:,3:] + 1) * [view["w"] / 2, view["h"] / 2]
a, b, c = np.swapaxes(np.rint(xy[faces]*256)/256, 0, 1)
def cross(x, y):
    return x[:,0] * y[:,1] - x[:,1] * y[:,0]

# Find the nearest triangle at each pixel within the winning draw.
area = cross(b-a, c-a)
hits = []
depth = np.fromfile(first / "1-gl-depth", "<f4").reshape(view["h"], view["w"])
for x,y in points:
    q = [x+.5, y+.5] - a
    s = np.sign(area)
    f, g = s*cross(q, c-a), s*cross(b-a, q)
    selected = np.flatnonzero((area!=0)&(f>=0)&(g>=0)&(f+g<=abs(area)))
    w = np.column_stack((abs(area)-f-g, f, g))[selected] / abs(area[selected,None])
    tri = clip[faces[selected]]
    z = .5 + .5 * np.sum(w*tri[:,:,2]/tri[:,:,3], axis=1)
    assert abs(z.min()-depth[y,x]) <= 1e-5
    hits.append(int(selected[z.argmin()]))
index, = set(hits)
vertices = xyz[faces[index]]
plane = vertices[:,0] - vertices[:,2]
assert np.all(plane == plane[0])

def gap(cross):
    n = cross / np.linalg.norm(cross)
    return float(abs(n[0])-abs(n[2]))

# At these magnitudes the float32 products and sums fit within float64.
def fused(a, b, c):
    return np.float32(np.float64(a)*np.float64(b)+np.float64(c))

records = []
for q in quads:
    k, = np.flatnonzero((points == q).all(axis=1))
    dx,dy = (np.float32(probe["foot"][field]["sample"][k][:3]) for field in ("albedo","surface"))
    assert dx[0] == dx[2] and dy[0] == dy[2]
    u,v,r,s = np.roll(dx,-1), np.roll(dy,-2), np.roll(dx,-2), np.roll(dy,-1)
    separated = gap(u*v - r*s)
    first_gap, second_gap = gap(fused(u,v,-(r*s))), gap(fused(-r,s,u*v))
    assert separated == 0 and first_gap > 0 and second_gap < 0
    records.append(dict(lowerLeft=q.tolist(), dx=dx.tolist(), dy=dy.tolist(),
                        separate=separated, first=first_gap, second=second_gap))

def field(folder, name):
    return np.fromfile(folder/("1-"+name),"<f4").reshape(view["h"], view["w"],4)
local = points[:,1],points[:,0]
result = {}
for key in ("albedo","surface"):
    baseline, fresh = field(first, "gl-"+key), field(second, "gl-"+key)
    assert np.array_equal(baseline[local],fresh[local])
    result[key] = {"maxNativeChange": float(np.abs(baseline-fresh).max())}
    for case in ("first","second","xy","zy","separate","raw","reversed"):
        data = probe[case][key]
        err = abs(np.asarray(data["sample"]) - baseline[local]).max(axis=1)
        result[key][case] = {"overFullFrame": data["count"],"missedQuadPeak":float(err.max())}
    assert result[key]["first"]["overFullFrame"] == 0
    assert result[key]["zy"]["missedQuadPeak"] <= 1/1024 < result[key]["xy"]["missedQuadPeak"]
    assert result[key]["second"]["overFullFrame"] == result[key]["separate"]["overFullFrame"]
summary = dict(draw=draw["key"], index=index, xMinusZ=float(plane[0]), vertices=vertices.tolist(), quads=records, scores=result)
if "--check" in sys.argv:
    assert json.loads(Path(__file__).with_suffix(".json").read_bytes()) == summary
print(json.dumps(summary, indent=2))
