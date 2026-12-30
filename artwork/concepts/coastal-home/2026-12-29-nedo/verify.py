"""CPU verification of the public sleeve transfer. Run python verify.py OUTPUT after run.py cuff.
Requires NumPy, SciPy and trimesh. Intersections count unique patch edges, separately by material.
"""

from pathlib import Path
import sys

out = Path(sys.argv[1]).resolve()
assert out.is_dir()
import json, numpy as np, trimesh
from pathlib import Path

root = out
data = json.loads((root / "mesh.json").read_text())
S = data["S"]
B = data["B"]
cloth = np.fromfile(root / "cloth.bin", np.float32).reshape(-1, len(S["ids"]), 3)
skin = np.fromfile(root / "skin.bin", np.float32).reshape(-1, len(B["ids"]), 3)
sf = np.array(S["faces"])
bf = np.array(B["faces"])
sr = np.array(S["rest"])
br = np.array(B["rest"])

import gzip
from scipy.spatial import cKDTree

with np.load(out / "cuff.npz", allow_pickle=False) as z:
    base = z["base"].astype(float)
    sim = z["sim"].astype(float)
    edges = z["edges"]
    faces = z["faces"]
    rest = z["rest"]
    pins = z["pins"]
    ids = np.array([S["ids"].index(i) for i in z["ids"]])
assert np.array_equal(cloth[:, ids], base)
assert np.isfinite(sim).all()
assert np.array_equal(base[:, pins], sim[:, pins])
assert len(base) == 91


def sorted_triangles(f):
    return {tuple(t) for t in np.sort(f, axis=1)}


panel = sorted_triangles(ids[faces])
outside = np.array([f for f in sf if tuple(sorted(f)) not in panel])
assert not np.isin(outside, ids[~pins]).any()
assert len(sf) - len(outside) == len(faces)
outside_edges = trimesh.Trimesh(sr, outside, process=False).edges_unique
body_edges = trimesh.Trimesh(br, bf, process=False).edges_unique
length = lambda p: np.linalg.norm(p, axis=-1)


def cross(V, e, W, t, skipshared=False, points=False):
    # An enclosing box for each primitive plus an L-infinity broad phase, then
    # two-sided segment/triangle intersections away from either endpoint.
    seg = V[e]
    tri = W[t]
    s = (seg[:, 0] + seg[:, 1]) * 0.5
    tl, th = tri.min(1), tri.max(1)
    tc = (tl + th) * 0.5
    sr = np.abs(seg[:, 0] - s)
    tr = (th - tl) * 0.5
    if len(s) > len(tc):
        pairs = cKDTree(tc).sparse_distance_matrix(
            cKDTree(s), float(sr.max() + tr.max() + 1e-10), p=np.inf, output_type="ndarray"
        )
        i, j = pairs["j"], pairs["i"]
    else:
        pairs = cKDTree(s).sparse_distance_matrix(
            cKDTree(tc), float(sr.max() + tr.max() + 1e-10), p=np.inf, output_type="ndarray"
        )
        i, j = pairs["i"], pairs["j"]
    keep = (np.abs(s[i] - tc[j]) <= sr[i] + tr[j] + 1e-10).all(1)
    i, j = i[keep], j[keep]
    if skipshared:
        keep = ~(e[i, :, None] == t[j, None, :]).any((1, 2))
        i, j = i[keep], j[keep]
    U = seg[i, 1] - seg[i, 0]
    E = tri[j, 1] - tri[j, 0]
    F = tri[j, 2] - tri[j, 0]
    T = seg[i, 0] - tri[j, 0]
    P = np.cross(U, F)
    Q = np.cross(T, E)
    dot = lambda x, y: np.einsum("ij,ij->i", x, y)
    det = dot(P, E)
    det[np.abs(det) < 1e-15] = np.nan
    u = dot(T, P) / det
    v = dot(U, Q) / det
    r = dot(F, Q) / det
    through = np.minimum(r, 1 - r) * length(U)
    hit = (u >= 0) & (v >= 0) & (u + v <= 1)
    if points:
        keep = np.where(hit & (through > 1e-6))[0]
        _, first = np.unique(i[keep], return_index=True)
        take = keep[first]
        return seg[i[take], 0] + r[take, None] * U[take]
    return [len(np.unique(i[hit & (through > threshold)])) for threshold in [1e-6, 0.0005]]


def check(which, t, indices):
    rows = []
    for k in indices:
        v = cloth[k].astype(float)
        v[ids] = t[k]
        b = skin[k].astype(float)
        arm = cross(v, ids[edges], b, bf)
        armBack = cross(b, body_edges, v, ids[faces])
        lining = cross(v, ids[edges], v, outside, True)
        liningBack = cross(v, outside_edges, v, ids[faces], True)
        self_x = cross(v, ids[edges], v, ids[faces], True)
        dist = length(t[k, edges[:, 0]] - t[k, edges[:, 1]])
        length0 = length(rest[edges[:, 0]] - rest[edges[:, 1]])
        ratios = dist / length0
        rows.append(
            [
                which,
                int(k),
                *arm,
                *armBack,
                *lining,
                *liningBack,
                *self_x,
                float(np.median(abs(ratios - 1))),
                float(np.percentile(ratios, 99)),
                float(max(ratios)),
            ]
        )
    print(
        which,
        "max counts",
        np.max(np.array(rows)[:, 2:12].astype(int), axis=0).tolist(),
        "sum counts",
        np.sum(np.array(rows)[:, 2:12].astype(int), axis=0).tolist(),
        "worst",
        max(rows, key=lambda r: sum(r[6:10])),
    )
    return rows


def storage():
    payload = []
    delta = (sim - base)[:, ~pins]
    rounded = np.rint(delta * 4000)
    assert np.max(np.abs(rounded)) <= 127
    quant = rounded.astype("i1")

    def errors(samples):
        motion = np.empty_like(delta)
        for a, b in zip(samples, samples[1:]):
            alpha = np.arange(b - a + 1)[:, None, None] / (b - a)
            motion[a : b + 1] = (quant[a] * (1 - alpha) + quant[b] * alpha) / 4000
        return length(motion - delta) * 1000

    for stride in [1, 5, 10, 15, 30, 0]:
        keep = list(range(0, len(sim), stride)) if stride else [0, len(sim) - 1]
        while True:
            errs = errors(keep)
            k = np.argmax(np.max(errs, axis=1))
            if stride or np.max(errs) < 1:
                break
            keep.append(int(k))
            keep.sort()
        raw = bytes(keep) + np.array(S["ids"], dtype="<u2")[ids[~pins]].tobytes() + quant[keep[1:]].tobytes()
        result = {
            "stride": stride,
            "kept": len(keep),
            "raw": len(raw),
            "gzip6": len(gzip.compress(raw, compresslevel=6, mtime=0)),
            "err_mm_max": float(errs.max()),
            "err_mm_p95": float(np.quantile(errs, 0.95)),
            "samples": keep if stride == 0 else [],
        }
        print(result)
        payload.append(result)
    return payload


stats = storage()
ticks = range(91)
rows = check("skinned", base, ticks) + check("nedo", sim, ticks)
import csv

with open(out / "crossings.csv", "w") as f:
    w = csv.writer(f)
    w.writerow(
        [
            "mesh",
            "step",
            "arm",
            "armTrimmed",
            "armReverse",
            "armReverseTrimmed",
            "shirt",
            "shirtTrimmed",
            "shirtReverse",
            "shirtReverseTrimmed",
            "self",
            "selfTrimmed",
            "medianAbsStrain",
            "ratio99",
            "ratioMax",
        ]
    )
    w.writerows(rows)
Path(out / "bytes.json").write_text(json.dumps(stats, indent=2))

# Render the same pose at 100 ms.
import csv

rows = list(csv.DictReader(open(out / "crossings.csv")))
records = [x for x in rows if x["mesh"] == "nedo"]
k = 30
# Use one physical camera for both poses. The projected area-weighted normal
# faces the viewer. The wearer remains upright, world +Y projects toward the top.
unit = lambda a: a / np.linalg.norm(a)
a, b, c = base[k][faces].transpose(1, 0, 2)
eye = unit(np.cross(b - a, c - a).sum(0))
right = unit(np.cross([0, 1, 0], eye))
up = np.cross(eye, right)
view = np.stack((right, -up, eye), axis=1)
origin = base[k].mean(axis=0)
print("view", eye, "dimensions", np.ptp((base[k] - origin) @ view, axis=0))

# Orthographic z-buffer and smooth vertex normals, 2 x supersampling. Pixel colors are diagnostic.
import zlib, struct, base64


def png(rgb):
    def chunk(k, data):
        return struct.pack(">I", len(data)) + k + data + struct.pack(">I", zlib.crc32(k + data))

    rgb = np.array(rgb, dtype=np.uint8)
    streams = b"".join(b"\0" + row.tobytes() for row in rgb)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", rgb.shape[1], rgb.shape[0], 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(streams, 9))
        + chunk(b"IEND", b"")
    )


def panel(project, groups, w, h):
    hh, ww = 2 * h, 2 * w
    depth = np.full((hh, ww), -np.inf)
    image = np.full((hh, ww, 3), [228, 235, 233], dtype=float)
    light = unit(np.array([-0.55, -0.65, 0.92]))
    for points, faces, col in groups:
        vertices = 2 * project(points)
        p, q, r = vertices[faces].transpose(1, 0, 2)
        normals = np.zeros_like(vertices)
        flat = -np.cross(q - p, r - p)
        for ids in faces.T:
            np.add.at(normals, ids, flat)
        normals /= np.maximum(1e-20, np.linalg.norm(normals, axis=-1)[:, None])
        for a, b, c in faces:
            p, q, r = vertices[[a, b, c]]
            l, y0 = np.maximum(0, np.floor(np.minimum(np.minimum(p, q), r)[:2])).astype(int)
            x1, y1 = np.minimum([ww, hh], 1 + np.floor(np.maximum(np.maximum(p, q), r)[:2])).astype(int)
            if x1 <= l or y1 <= y0:
                continue
            x, y = np.arange(l, x1)[None, :] + 0.5 - p[0], np.arange(y0, y1)[:, None] + 0.5 - p[1]
            u, v = q - p, r - p
            det = u[0] * v[1] - u[1] * v[0]
            if abs(det) < 1e-10:
                continue
            s = (x * v[1] - y * v[0]) / det
            t = (y * u[0] - x * u[1]) / det
            z = p[2] + s * u[2] + t * v[2]
            prior = depth[y0:y1, l:x1]
            mask = (s >= 0) & (t >= 0) & (s + t <= 1) & (z > prior)
            if not mask.any():
                continue
            s, t = s[mask][:, None], t[mask][:, None]
            norm = normals[a] + s * (normals[b] - normals[a]) + t * (normals[c] - normals[a])
            norm /= np.maximum(1e-20, np.linalg.norm(norm, axis=-1)[:, None])
            shade = 0.60 + 0.45 * np.maximum(0, norm @ light) + 0.05 * np.maximum(0, norm[:, 2])
            target = image[y0:y1, l:x1]
            target[mask] = shade[:, None] * col
            prior[mask] = z[mask]
    raster = png(np.clip(image.reshape(h, 2, w, 2, 3).mean((1, 3)), 0, 255))
    return base64.b64encode(raster).decode("ascii")


svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1160" height="644" viewBox="0 0 1160 644" role="img" aria-labelledby="title desc"><title id="title">Outer sleeve during a pull-up</title><desc id="desc">With its border fixed to the animated shirt, a NeDO cloth patch cuts through the inner shirt and arm. The original stays clear.</desc><rect width="1160" height="644" fill="#F8F7F2"/><g font-family="DejaVu Sans, sans-serif" fill="#17303A">'
]


def text(x, y, label, font=17, bold=False, fill="#17303A", anchor="start"):
    svg.append(
        f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="{font}" font-weight="{700 if bold else 400}" fill="{fill}">{label}</text>'
    )


def dot(x, y, color, r=5):
    svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{color}" stroke="#fff" stroke-width="1.2"/>')


def line(x, y, X, Y, c="#ABC1C3", w=1):
    svg.append(f'<line x1="{x}" y1="{y}" x2="{X}" y2="{Y}" stroke="{c}" stroke-width="{w}"/>')


text(34, 43, "Outer sleeve at 100 ms", 28, True)
for x, title, col in [
    (565, "Sleeve patch", "#007D79"),
    (765, "Shirt crossing", "#DE6524"),
    (950, "Arm crossing", "#752B7C"),
]:
    dot(x, 35, col, 7)
    text(x + 14, 41, title, 16, False)
for j, (mesh, title) in enumerate([(base, "Original skinning"), (sim, "NeDO with pinned edges")]):
    left = 34 + j * 560
    text(left, 83, title, 19, True)
    w, h = 532, 302
    v = cloth[k].astype(float)
    v[ids] = mesh[k]
    arm = skin[k].astype(float)
    hits = cross(v, ids[edges], v, outside, True, points=True)
    hitsArm = cross(v, ids[edges], arm, bf, points=True)
    print("points", len(hits), len(hitsArm))
    text(left + w, 83, f"{len(hits)} shirt  /  {len(hitsArm)} arm", 16, False, "#365966", "end")
    svg.append(
        f'<svg x="{left}" y="100" width="{w}" height="{h}" overflow="hidden"><rect width="{w}" height="{h}" fill="#E4EBE9"/>'
    )

    def project(P):
        return (P - origin) @ view * 1570 + [w * 0.5, h * 0.5, 0]

    rgb = panel(
        project,
        [(arm, bf, [129, 146, 145]), (v, outside, [161, 177, 180]), (v, ids[faces], [15, 151, 146])],
        w,
        h,
    )
    svg.append(f'<image width="{w}" height="{h}" xlink:href="data:image/png;base64,{rgb}"/>')
    for points, col in [(hits, "#DE6524"), (hitsArm, "#752B7C")]:
        for x, y, _ in project(points):
            dot(x, y, col, 4.3)
    line(w - 104, h - 24, w - 104 + round(1570 * 0.05), h - 24, "#17303A", 3)
    text(w - 104, h - 34, "50 mm", 13)
    svg.append("</svg>")
text(34, 435, "Patch edges crossing each surface", 19, True)
text(1126, 435, "91 samples at 300 Hz", 16, False, "#365966", "end")
for count in [0, 60, 120]:
    y = 579 - count
    line(84, y, 1116, y)
    text(69, y + 5, str(count), 14, False, "#365966", "end")
for tick in [0, 30, 60, 90]:
    x = 84 + 1032 * tick / 90
    line(x, 459, x, 579, "#92A7AA" if tick == k else "#D4DFDE", 1.5)
    text(x, 604, str(round(1000 * tick / 300)) + " ms", 14, False, "#365966", "middle")
for field, col in [("shirt", "#DE6524"), ("arm", "#752B7C")]:
    pts = " ".join(f"{84 + 1032 * i / 90:.1f},{579 - int(t[field])}" for i, t in enumerate(records))
    svg.append(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="3" stroke-linejoin="round"/>')
    dot(84 + 1032 * k / 90, 579 - int(records[k][field]), col)
text(
    34,
    632,
    "Original skinning stayed at zero. Dots mark crossing edges, including those behind the visible surface.",
    15,
    False,
    "#365966",
)
svg.append("</g></svg>")
Path(out / "cuff.svg").write_text("\n".join(svg))
