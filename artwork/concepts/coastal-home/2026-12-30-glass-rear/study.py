"""CPU glass reconstruction from two independent WGSL opaque studies.
The exact native controls and the full transmission input must both pass.
No native color is loaded before the scoring loop.
"""

from pathlib import Path
import numpy as np
import sys, json, base64

ROOT = Path(sys.argv[1])
sys.path.insert(
    0,
    str(
        Path(sys.argv[2])
        if len(sys.argv) > 2 and not sys.argv[2].startswith("--")
        else Path(__file__).resolve().parent.parent / "2026-12-30-glass-wide"
    ),
)
import glass

cap = ROOT / "2026-12-30-shelf-cross/opal/captures"
wide = ROOT / "2026-12-30-shelf-wide/capture/trial/measurement/captures"
room = ROOT / "2026-12-30-shelf-sediment/lime/rigged"
original = "--original-joints" in sys.argv
bird = ROOT / ("2026-12-30-shelf-gull/normal/rigged" if original else "2026-12-30-gull-clip/corrected/rigged")
record = "results.json" if original else "corrected.json"
ref = ROOT / "2026-12-30-shelf-glass/opal"
f = glass.frame(cap)
fw = glass.frame(wide)
u = f["surface"]["values"]
eye = np.array(f["eye"])
view = np.reshape(f["matrix"], (4, 4))
proj = np.reshape(f["projCam"], (4, 4))
screen = np.array([640, 360])
ff = glass.signatures(cap, f)
ww = glass.signatures(wide, fw)
assert sorted(ff) == sorted(ww) and len(set(ff)) == 253
for entry in json.loads(Path(__file__).with_name("geometry.json").read_bytes()):
    for key in ["xyz", "idx", "normal"]:
        assert glass.sha((cap / f"0-{key}{entry['id']}.bin").read_bytes()) == entry[key]
for k in ["eye", "matrix", "projCam", "objects", "fog", "seconds"]:
    assert f[k] == fw[k]
assert not u["contactEnabled"] and u["slfReady"] and u["installActive"]
assert f["fog"]["near"] > 54 and u["envMapIntensity"] == 1
assert [m["id"] for m in f["draws"][-3:]] == [250, 251, 252]
assert all(m["side"] == 1 and not m["reverse"] and m["test"] and m["write"] and m["func"] == 3 for m in f["draws"][-3:])
idmap = np.array([ff.index(x) for x in ww], int)
num = (glass.read(room / "shader-identity.bin") * 4 - 1).astype(int)
assert num.min() >= 0 and num.max() < 253
ids = idmap[num]
slots = glass.read(room / "shader-samples.bin", 12).reshape(-1, 4, 3)
G = glass.read(bird / "shader-samples.bin", 12).reshape(-1, 4, 3)
gull = np.isin(ids, [m["id"] for m in f["draws"] if "gull" in m["name"].lower()])
assert np.array_equal(glass.read(bird / "shader-identity.bin"), glass.read(room / "shader-identity.bin"))
assert np.sum(gull) == 15253 and not slots[gull].any()
slots[gull] = G[gull]
assert np.array_equal(glass.read(room / "shader-lit.bin"), glass.read(room / "shader-repeat.bin"))
assert np.array_equal(glass.read(room / "shader-dark.bin"), glass.read(room / "shader-restore.bin"))


# Rasterize at the four D3D sample locations using 8-bit subpixel coverage.
# Recover opaque depths from independent GPU ownership IDs and decoded triangles.
def norm(x):
    return x / np.maximum(1e-15, np.linalg.norm(x, axis=-1, keepdims=True))


def dot(x, y):
    return (x * y).sum(-1)


def cross(x, y):
    return x[..., 0] * y[..., 1] - x[..., 1] * y[..., 0]


def bary(a, p):
    edges = np.roll(a, -1, 1) - a
    dist = cross(edges, p[:, None, :] - a)
    return np.roll(dist, -1, 1) / cross(edges[:, 0], edges[:, 1])[:, None]


def raster(i, targets=None):
    rear = targets is None
    d = f["draws"][i]
    assert not d["skin"] and not d["instanced"]
    x = glass.read(cap / f"0-xyz{i}.bin", 3)
    ind = np.fromfile(cap / f"0-idx{i}.bin", "<u4")[d["start"] : d["start"] + d["count"]].reshape(-1, 3)
    clip = (
        np.column_stack([x, np.ones(len(x))]).astype("f4") @ np.array(d["view"], "f4").reshape(4, 4) @ proj.astype("f4")
    )
    pts = clip[:, :2] / clip[:, 3:4] * 0.5 + 0.5
    xy = pts * screen
    tri = xy[ind]
    fixed = np.rint(tri * 256) / 256
    edges = np.roll(fixed, -1, 1) - fixed
    area = cross(edges[:, 0], edges[:, 1])
    valid = (area < 0 if rear else area != 0) & (clip[ind, 3].min(1) > 0)
    a = np.maximum(0, np.floor(fixed.min(1)).astype(int))
    b = np.minimum(screen, np.ceil(fixed.max(1)).astype(int))
    dx, dy = np.maximum(0, b - a).T
    if rear:
        size = dx * dy * 4 * valid
        t = np.repeat(np.arange(len(ind)), size)
        rel = np.arange(size.sum()) - np.repeat(size.cumsum() - size, size)
        cols = a[t, 0] + rel // 4 % dx[t]
        rows = a[t, 1] + rel // 4 // dx[t]
        slot = rel % 4
        addr = (rows * 640 + cols) * 4 + slot
    else:
        # The depth test only needs opaque triangles at candidate glass addresses.
        # Test their bounds in small batches before allocating barycentric inputs.
        c, r = targets // 4 % 640, targets // 4 // 640
        candidate = np.flatnonzero(valid & (dx * dy > 0))
        hits = []
        for j in range(0, len(candidate), 64):
            k = candidate[j : j + 64]
            mask = (c >= a[k, 0, None]) & (c < b[k, 0, None]) & (r >= a[k, 1, None]) & (r < b[k, 1, None])
            ii, jj = np.nonzero(mask)
            hits.append(np.column_stack((k[ii], jj)))
        t, index = np.concatenate(hits).T
        addr = targets[index]
        slot = addr % 4
        cols = c[index]
        rows = r[index]
    off = np.array([[3, 1], [7, 3], [1, 5], [5, 7]]) / 8
    center = np.column_stack((cols, rows)) + 0.5
    pos = center - 0.5 + off[slot]
    e = edges[t] * np.sign(area[t, None, None])
    side = cross(e, pos[:, None, :] - fixed[t])
    tl = (e[:, :, 1] < 0) | ((e[:, :, 1] == 0) & (e[:, :, 0] > 0))
    ok = ((side > 0) | ((side == 0) & tl)).all(1)
    t = t[ok]
    addr = addr[ok]
    center = center[ok]
    pos = pos[ok]
    w = clip[ind[t], 3].astype(float)
    # Using reciprocal W as our near metric preserves relative ordering for this projection.
    depth = (bary(tri[t], pos) / w).sum(1)
    if not rear:
        return addr, depth
    n = glass.read(cap / f"0-normal{i}.bin", 3)
    return addr, depth, t, center, tri[t], w, x[ind[t]], n[ind[t]]


parts = []
for i in [250, 251, 252]:
    parts.append(raster(i))
addr, depth, ti, pix, tri, w, xyz, normals = [np.concatenate(v) for v in zip(*parts)]
material = np.concatenate([np.broadcast_to(k + 250, len(p[0])) for k, p in enumerate(parts)])
opaque = np.zeros(ids.size)
for k in np.unique(ids.ravel()[addr]):
    places, z = raster(k, np.unique(addr[ids.ravel()[addr] == k]))
    np.maximum.at(opaque, places, z)
assert not np.any(opaque[addr] == 0)
winner = opaque.copy()
np.maximum.at(winner, addr, depth)
sel = winner[addr] == depth
addr, depth, ti, pix, tri, w, xyz, normals, material = [
    a[sel] for a in (addr, depth, ti, pix, tri, w, xyz, normals, material)
]
assert len(set(addr)) == len(addr)
cov = np.bincount(addr // 4, minlength=640 * 360) * 0.25
cached = glass.read(ref / "rear.bin")[:, 3]
print("covered", len(addr), (cov > 0).sum(), "coverage errors", (cov != cached).sum())
print("material hits", np.unique(material, return_counts=True))


def weights(p):
    b = bary(tri, p) / w
    return b / b.sum(1, keepdims=True)


def interp(v, p=pix):
    return np.sum(weights(p)[:, :, None] * v, axis=1)


point = interp(xyz)
vert = norm(-normals @ view[:3, :3])
N = norm(interp(vert))
worldN = norm(N @ view[:3, :3].T)
base = np.floor(pix / 2) * 2 + 0.5
anchor = norm(interp(vert, base))
delta = np.maximum(abs(norm(interp(vert, base + [1, 0])) - anchor), abs(norm(interp(vert, base + [0, 1])) - anchor))
rough = np.minimum(1, delta.max(1) + np.array([f["draws"][k]["optics"]["roughness"] for k in material]))
print("bounds", point.min(0), point.max(0), rough.min(), rough.max())


# Surface inputs follow shelf-sediment's shadeSurface, with the archive's
# limits on fixture regions and a reversed surface normal for back faces.
def axis(k):
    return np.array(u[k + "[0]"])


def saturate(a):
    return np.clip(a, 0, 1)


def smooth(a):
    t = saturate(a)
    return t * t * (3 - 2 * t)


def norm1(x):
    return np.linalg.norm(x, axis=-1)


def sr(s, dtype="<f4"):
    return np.frombuffer(base64.b64decode(s), dtype)


def h2(a):
    h = a.astype("f2")
    return np.where(h > a, np.nextafter(h, np.float16(-np.inf)), h).astype(float)


def lamp_line(a, b):
    m = a - point
    n = b - point
    d = b - a
    x = dot(m, worldN)
    y = dot(n, worldN)
    c = (x < 0) & (y > 0)
    e = (y < 0) & (x > 0)
    t = np.where(c | e, (y - x), 1)
    cut = (y[:, None] * m - x[:, None] * n) / t[:, None]
    m[c] = cut[c]
    n[e] = cut[e]
    r, s = norm1(m), norm1(n)
    base = dot(m, n)
    support = np.where(base < 0, np.sum(np.cross(m, n) ** 2, 1) / (r * s - base + 1e-40), r * s + base)
    return np.where(
        (support > 0) & (np.maximum(x, y) > 0),
        norm1(n - m) * (np.maximum(x, 0) / r + np.maximum(y, 0) / s) / np.maximum(support, 1e-40),
        0,
    )


def probes():
    src, sh, mom = [sr(f["surface"][name]).reshape(-1, 4) for name in ["slfPositions", "slfCoefficients", "slfMoments"]]
    result = np.zeros_like(point)
    total = 0
    region = 10
    for j, (a, b) in enumerate(zip(axis("slfRegionMin"), axis("slfRegionMax"))):
        if j == region:
            continue
        q = point
        direction = axis("slfRegionAxis")[j]
        if direction[2] > 0.5:
            assert list(direction) == [0, 1, 1, 1]
            frame = axis("slfRegionFrame")[j]
            q = point - frame[:3]
            q[:, 1] -= q[:, 2] * frame[3]
        assert np.all(np.maximum(a - q, q - b).max(1) > 0.25)
    lo, hi = axis("slfRegionMin")[region], axis("slfRegionMax")[region]
    basis = np.column_stack([np.ones(len(point)), worldN])
    ww = saturate(2 * (point - lo) / (hi - lo) - 0.5)
    for k in range(8):
        j = 8 * region + k
        if src[j, 3] < 0.5:
            continue
        weight = np.prod(np.where((k >> np.arange(3)) & 1, ww, 1 - ww), 1)
        off = point + worldN * 0.035 - src[j, :3]
        dist = norm1(off)
        n = norm(off)
        code = n / abs(n).sum(1, keepdims=True)
        uv = np.where(code[:, 2:] < 0, (1 - abs(code[:, 1::-1])) * np.where(code[:, :2] < 0, -1, 1), code[:, :2])
        c = (0.5 * uv + 0.5) * 8 - 0.5
        ij = np.floor(c).astype(int)
        a = c - ij
        value = np.zeros_like(uv)
        for x in range(2):
            for y in range(2):
                ix = ij[:, 0] + x
                iy = ij[:, 1] + y
                outside = (ix < 0) | (ix >= 8)
                ix = np.where(ix < 0, -1 - ix, np.where(ix >= 8, 15 - ix, ix))
                iy = np.where(outside, 7 - iy, iy)
                outside = (iy < 0) | (iy >= 8)
                iy = np.where(iy < 0, -1 - iy, np.where(iy >= 8, 15 - iy, iy))
                ix = np.where(outside, 7 - ix, ix)
                value += mom[64 * j + ix + 8 * iy, :2] * np.prod(np.where([x, y], a, 1 - a), 1, keepdims=True)
        var = np.maximum(0.0001, value[:, 1] - value[:, 0] ** 2)
        visibility = var / (var + np.maximum(dist - value[:, 0], 0) ** 2)
        weight *= visibility**3 * np.maximum(0.05, (1 - dot(worldN, n)) * 0.5) ** 2
        total += weight
        result += np.maximum(0, basis @ sh[j * 4 : j * 4 + 4, :3]) * weight[:, None]
    cover = 1 - smooth(np.maximum(lo - point, point - hi).max(1) / 0.25)
    return result / np.maximum(1e-6, total[:, None]) * cover[:, None] + np.maximum(0, basis @ axis("slfFallback")) * (
        1 - cover[:, None]
    )


def pcf():
    shadow = f["surface"]["shadow"]
    texels = sr(shadow["bytes"], "<u4").reshape(shadow["height"], shadow["width"])
    # FLIP_SIDED reverses the transformed normal before the shadow bias.
    pos = point + interp(norm(-normals)) * u["directionalLightShadows[0].shadowNormalBias"]
    projected = np.column_stack([pos, np.ones(len(pos))]) @ axis("directionalShadowMatrix").reshape(4, 4)
    tex = projected[:, :2] * 2048 + 0.5
    frac = tex - np.floor(tex)
    xy = np.floor(tex).astype(int) - [shadow["x"], shadow["y"]]
    z = projected[:, 2] + u["directionalLightShadows[0].shadowBias"]
    assert xy.min() > 2 and (xy.max(0) < np.array(texels.shape[::-1]) - 2).all()
    acc = np.zeros(len(xy))
    for j in [-2, -1, 0, 1]:
        for k in [-2, -1, 0, 1]:
            w = np.where(np.array([j, k]) == -2, 1 - frac, np.where(np.array([j, k]) == 1, frac, 1))
            acc += (z <= texels[xy[:, 1] + k, xy[:, 0] + j] / 2**32) * w.prod(1)
    return acc / 9


def environment(d):
    tex = sr(f["surface"]["pmrem"]["bytes"]).reshape(1024, 768, 4)[:, :, :3]
    r = rough
    level = np.select(
        [r >= 0.8, r >= 0.4, r >= 0.305, r >= 0.21],
        [(1 - r) * 5 - 2, (0.8 - r) * 7.5 - 1, 2 + (0.4 - r) / 0.095, 3 + (0.305 - r) / 0.095],
        -2 * np.log2(1.16 * r),
    )
    level = np.clip(level, -2, 8)
    x, y, z = d.T
    ax, ay, az = abs(d).T
    xf = (ax > az) & (ax > ay)
    zf = ~xf & (az > ay)
    face = np.where(xf, np.where(x > 0, 0, 3), np.where(zf, np.where(z > 0, 2, 5), np.where(y > 0, 1, 4)))
    uu = np.select([xf, zf], [np.where(x > 0, z, -z), np.where(z > 0, -x, x)], -x)
    vv = np.where(xf | zf, y, np.where(y > 0, -z, z))
    uv = 0.5 + 0.5 * np.column_stack([uu, vv]) / abs(d).max(1, keepdims=True)

    def one(k):
        size = 2 ** np.maximum(k, 4)
        pt = uv * (size - 2)[:, None] + 0.5
        px = pt[:, 0] + (face % 3) * size + np.maximum(4 - k, 0) * 48
        py = pt[:, 1] + (face >= 3) * size + 4 * (256 - size)
        return glass.bilinear(tex, px, py)

    a = level - np.floor(level)
    return one(np.floor(level)) * (1 - a[:, None]) + one(np.ceil(level)) * a[:, None]


# Lambertian and dielectric contributions are separate here. Transmission
# replaces a fraction of diffuse light while leaving specular light in place.
meta = [f["draws"][k] for k in material]
prop = lambda key: np.array([m["optics"][key] for m in meta])
assert not prop("metalness").any() and (prop("ior") == 1.5).all()
v = norm(eye - point)
V = v @ view[:3, :3]
nv = saturate(dot(N, V))
r = rough
color = prop("color")
trans = np.array([m["transmission"] for m in meta])
sun = np.array(u["directionalLights[0].direction"])
sunrgb = np.array(u["directionalLights[0].color"])
pc = pcf()
print("sun pixel max", pc.max(), "shadow active", np.count_nonzero(pc))
irr = probes()
print("probes", irr.min(), irr.max())


def direct(l, rgb):
    h = norm(l + V)
    nl = saturate(dot(N, l))
    nh = saturate(dot(N, h))
    vh = saturate(dot(V, h))
    fresnel = 0.04 + 0.96 * np.exp2((-5.55473 * vh - 6.98316) * vh)
    a2 = r**4
    visibility = 0.5 / np.maximum(nv * np.sqrt(a2 + (1 - a2) * nl**2) + nl * np.sqrt(a2 + (1 - a2) * nv**2), 1e-6)
    ndf = a2 / (np.pi * (nh**2 * (a2 - 1) + 1) ** 2)
    return nl[:, None] * rgb * color / np.pi, (nl * fresnel * visibility * ndf)[:, None] * rgb


diff, spec = direct(sun, sunrgb * pc[:, None])
for name in ["pointLights[" + str(i) + "]" for i in range(7)] + ["spotLights[0]"]:
    d = u[name + ".position"] - (point - eye) @ view[:3, :3]
    length = norm1(d)
    if length.min() > u[name + ".distance"]:
        continue
    assert "spot" not in name
    rgb = (saturate(1 - (length / u[name + ".distance"]) ** 4) ** 2 / np.maximum(0.01, length**2))[:, None] * u[
        name + ".color"
    ]
    dx, sx = direct(norm(d), rgb)
    diff += dx
    spec += sx


def fixture_hits(group, i):
    a = axis(group + "Min")[i, :3]
    b = axis(group + "Max")[i, :3]
    return ((point >= a - 0.05001) & (point <= b + 0.05001)).all(1)


assert np.min(point[:, 2] - u["wellRegionMax"][2]) > 1
for i, rgb in enumerate(axis("installLineColor")):
    inside = fixture_hits("installLine", i)
    if not inside.any() or not rgb.any():
        continue
    assert inside.all() and axis("installLineMin")[i, 3] == 0
    line = lamp_line(axis("installLineA")[i], axis("installLineB")[i])
    diff += line[:, None] * axis("installLineColor")[i] * color / np.pi
for i, tint in enumerate(axis("installPointColor")):
    inside = fixture_hits("installPoint", i)
    if not inside.any() or not tint[:3].any():
        continue
    assert axis("installPointCone")[i, 3] == 0 and tint[3] == 0
    offset = axis("installPointPosition")[i] - point
    amount = np.maximum(dot(norm(offset), worldN), 0) / np.maximum(dot(offset, offset), 0.0001)
    diff[inside] += amount[inside, None] * tint[:3] * color[inside] / np.pi
    print("point", i, int(inside.sum()), float(amount[inside].max()))
R = r[:, None] * [-1, -0.0275, -0.572, 0.022] + [1, 0.0425, 1.04, -0.04]
A = np.minimum(R[:, 0] ** 2, np.exp2(-9.28 * nv)) * R[:, 0] + R[:, 1]
fab = A[:, None] * [-1.04, 1.04] + R[:, 2:]
single = 0.04 * fab[:, 0] + fab[:, 1]
ems = 1 - fab.sum(1)
avg = 0.04 + 0.96 * 0.047619
multi = single * avg / (1 - ems * avg) * ems
diff += irr / np.pi * color * (1 - single - multi)[:, None]
reflected = norm((2 * dot(v, worldN)[:, None] * worldN - v) * (1 - r[:, None] ** 2) + worldN * r[:, None] ** 2)
sky = environment(reflected)
spec += irr / np.pi * multi[:, None] + sky * single[:, None] * u["envMapIntensity"]
fields = np.zeros((len(material), 40))
fields[:, 4:7] = point
fields[:, 8:11] = worldN
fields[:, 11] = r
fields[:, 12:15] = v
fields[:, 15] = 1.5
fields[:, 16:19] = 1
fields[:, 19] = prop("thickness")
fields[:, 20:23] = prop("attenuationColor")
fields[:, 23] = prop("attenuationDistance")
fields[:, 24:27] = color
fields[:, 28:31] = 0.04
fields[:, 31] = 1
ray = glass.optics(f, fields)


def evaluate(tex):
    transmitted = ray(tex)[:, :3]
    return (1 - trans[:, None]) * diff + spec + trans[:, None] * transmitted


def resolve(samples):
    return h2(samples).reshape(-1, 4, 3).mean(1).astype("f2").astype("f4")


def compose(radiance, base):
    candidate = base.reshape(-1, 3).copy()
    candidate[addr] = radiance
    return resolve(candidate)


# Keep full precision until each stage would write FP16. The lamp has no
# coverage under the rear pass. Use the archived hardware color resolve for
# complete pixels and combine the two incomplete passes at the sample level.
lamps = [d for d in f["draws"] if d["lamp"]]
(lamp,) = lamps
mask = ids == lamp["id"]
assert mask.sum() == 638 and not mask.ravel()[addr].any()
front = glass.read(ROOT / "2026-12-30-shelf-front/fields.bin", 40)
assert not front[:, 32:].any()
assert (
    glass.sha(front.tobytes())
    == json.loads((ROOT / "2026-12-30-shelf-front/evidence.json").read_bytes())["replay"]["fields.bin"]
)
front_shader = glass.optics(f, front)


def render(key):
    background = glass.read(room / f"shader-{key}.bin").copy()
    covered = background[:, 3] == 1
    assert np.array_equal(~covered, np.any(gull, axis=1))
    background[~covered, :3] = resolve(slots[~covered])
    background[:, 3] = 1
    if key == "lit":
        source = slots + mask[:, :, None] * lamp["lamp"]["radiance"]
    else:
        source = slots
    sample_only = resolve(source)
    transmission = evaluate(background)
    full = background.copy()
    mixed = compose(transmission, source)
    full[active, :3] = mixed[active]
    return background, full, front_shader(full), sample_only


active = cov > 0
assert np.array_equal(cov, cached) and not (active & ~(glass.read(room / "shader-dark.bin")[:, 3] == 1)).any()
off = render("dark")
on = render("lit")
zeroed = off[0].copy()
zeroed[gull.any(1), :3] = 0
without_gull = compose(evaluate(zeroed), slots)
without_glass = front_shader(off[0])
assert all(np.array_equal(x, y) for x, y in zip(off, render("dark")))
assert all(np.array_equal(x, y) for x, y in zip(on, render("lit")))
# Open all native colors only after both absolute renders and controls.
report = {
    "opaque_inputs": {
        key: glass.sha((prefix / f"shader-{name}.bin").read_bytes())
        for key, prefix, name in [
            ("gull", bird, "samples"),
            ("other", room, "samples"),
            ("dark", room, "dark"),
            ("lit", room, "lit"),
        ]
    },
    "fields": glass.sha(front.tobytes()),
    "signatures": glass.sha("".join(sorted(ff)).encode()),
    "hits": int(len(addr)),
    "pixels": int(active.sum()),
    "material": {f["draws"][int(k)]["name"]: int((material == k).sum()) for k in np.unique(material)},
    "captures": {},
}
for tag, path in [("opal", cap), ("wide", wide)]:
    tests = {}
    exact = {}

    def gl(name, col=4):
        return glass.read(path / f"0-{name}.bin", col)

    for i, j in [
        ("full", "both"),
        ("full", "return"),
        ("full", "after"),
        ("full", "restored"),
        ("dark", "blackAgain"),
        ("fullZ", "darkZ"),
    ]:
        for suffix in ["", "Z"] if i != "fullZ" else [""]:
            x, y = gl(i + suffix), gl(j + suffix)
            if not np.array_equal(x, y):
                exact[i + "_" + j + suffix] = int((x != y).sum())
    for i, j in [("both", "return"), ("black", "blackAgain")]:
        for stem in ["Mip", "OpaqueMip"]:
            for level in range(10):
                assert np.array_equal(gl(i + stem + str(level)), gl(j + stem + str(level)))
    fields = gl("fields", 40)
    ordered = lambda m: m[np.lexsort(m[:, :3].T)]
    assert np.array_equal(ordered(fields), ordered(gl("repeatFields", 40)))
    assert np.array_equal(fields[:, :3], front[:, :3])
    assert np.array_equal(fields[:, 11], front[:, 11])
    misses = {}
    for label, source, res, answer in [("off", "black", off, gl("without")), ("on", "both", on, fields[:, 32:36])]:
        background, pred, fg, sample_only = res
        opaque = gl(source + "OpaqueMip0")
        actual = gl(source + "Mip0")
        assert np.array_equal(active, np.any(opaque != actual, axis=1))
        tests["rear_" + label] = glass.compare(pred[active], actual[active])
        tests["front_" + label] = glass.compare(fg, answer)
        tests["raw_frame_" + label] = glass.compare(pred, actual)
        checks = np.flatnonzero(np.max(abs(pred - actual), axis=1) > glass.gate)
        misses[label] = checks.tolist()
        other = np.flatnonzero(np.max(abs(sample_only - opaque[:, :3]), axis=1) > glass.gate)
        misses["manual_resolve_" + label] = other.tolist()
        for k in (250, 251, 252):
            pix_id = np.unique(addr[material == k] // 4)
            tests["rear_" + str(k) + "_" + label] = glass.compare(pred[pix_id], actual[pix_id])
    tests["geometry"] = glass.compare(front[:, 4:32], fields[:, 4:32])
    tests["response"] = glass.compare(on[2] - off[2], fields[:, 32:36] - gl("without"))
    tests["rear_response"] = glass.compare((on[1] - off[1])[active], (gl("bothMip0") - gl("blackMip0"))[active])
    impact = glass.compare(fields[:, 32:36], gl("without"))
    controls = {
        "lamp_change": impact,
        "no_opaque_gull": glass.compare(without_gull[active], gl("blackMip0")[active, :3]),
        "no_back_faces": glass.compare(without_glass, gl("without")),
    }
    assert impact["failed"] >= 100 and controls["no_back_faces"]["failed"] > 0
    report["captures"][tag] = dict(tests=tests, exact_failures=exact, misses=misses, controls=controls)
print(json.dumps(report, indent=2))
if "--record" in sys.argv:
    Path(record).write_text(json.dumps(report, indent=2) + "\n")
elif "--check" in sys.argv:
    assert report == json.loads(Path(__file__).with_name(record).read_bytes())
elif any(q["exact_failures"] or any(t["failed"] for t in q["tests"].values()) for q in report["captures"].values()):
    raise SystemExit("Original frame or repeat control failed")
