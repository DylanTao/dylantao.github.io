"""Six two-sided glazed surfaces in one static crop. Input and outputs are linear RGBA."""

from pathlib import Path
import numpy as np
import json, base64, hashlib

LAYERS = tuple(range(15, 21))
GATE = 1 / 1024
# Pin the concatenated original vertex and fragment sources for this study.
SHADERS = {
    1: "be339a8df098beeca4e203e8a9b7b7e5973784d16968be5e55a976166c55548c",
    0: "b84eb288ee2afb8c798cd6ec70b7bbeb48e296446df36b7696d0c074e7ebdd26",
}


def norm(a):
    return a / np.linalg.norm(a, axis=-1, keepdims=True)


def dot(a, b):
    return (a * b).sum(-1)


def sat(x):
    return np.clip(x, 0, 1)


def mat(a):
    return np.reshape(a, (4, 4))


def affine(x, m):
    return x @ m[:3, :3] + m[3, :3]


def cross(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def decode(encoded, dtype="<f4"):
    return np.frombuffer(base64.b64decode(encoded), dtype)


def load(root):
    f = json.loads((root / "frames.json").read_bytes())
    assert not f["errors"]
    (d,) = f["data"]
    assert (d["w"], d["h"]) == (640, 360)
    ids = np.array(d["mainAddresses"])
    assert len(ids) == len(set(ids)) == 1718
    return d, ids


def raster(root, d, ids, i, omit_mirror):
    # Reuse the edge and perspective interpolation rules from window.py.
    layer = d["lateInputs"][str(i)]
    assert layer["blend"] == [201, 205, 200, 201]
    assert layer["material"] == "facade low-iron glass"
    assert not layer["start"] and layer["count"] is None and layer["group"] is None
    v = layer["values"]
    back = layer["side"] == 1
    source = "\n".join(layer["shaders"]).encode()
    assert hashlib.sha256(source).hexdigest() == SHADERS[layer["side"]]
    assert all(("#define FLIP_SIDED" in s) == back for s in layer["shaders"])
    # The lounge door has a negative determinant. Three reverses winding on a
    # mirrored mesh, independently of FLIP_SIDED for its vertex normals.
    mirrored = np.linalg.det(mat(v["modelMatrix"])) < 0 and not omit_mirror
    coords = np.column_stack((ids % 640, ids // 640)) + 0.5

    def attr(key):
        return np.fromfile(root / f"0-later{i}-{key}.bin", "<f4").reshape(-1, 3).astype(float)

    faces = np.fromfile(root / f"0-later{i}-idx.bin", "<u4").reshape(-1, 3)
    x = attr("position")
    p = affine(x, mat(v["modelViewMatrix"]))
    world = affine(x, mat(v["modelMatrix"]))
    n = norm(attr("normal") @ np.reshape(v["normalMatrix"], (3, 3))) * (-1 if back else 1)
    wn = norm(n @ mat(v["viewMatrix"])[:3, :3].T)
    clip = np.c_[p, np.ones(len(p))] @ mat(v["projectionMatrix"])
    assert (clip[:, 3] > 0).all()
    xy = (1 + clip[:, :2] / clip[:, 3, None]) * [320, 180]
    rows = []
    for face in faces:
        a, b, e = xy[face]
        area = cross(b - a, e - a)
        if area == 0 or (area < 0) != (back != mirrored):
            continue
        s, t, r = np.round(xy[face] * 256) / 256
        k = cross(t - s, r - s)
        if k == 0:
            continue
        l = cross(coords - s, r - s) / k
        h = cross(t - s, coords - s) / k
        sel = np.flatnonzero((l >= 0) & (h >= 0) & (l + h <= 1))
        if not len(sel):
            continue

        def weights(q):
            l = cross(q - a, e - a) / area
            h = cross(b - a, q - a) / area
            w = np.column_stack((1 - l - h, l, h)) / clip[face, 3]
            return w / w.sum(1, keepdims=True)

        w = weights(coords[sel])
        # Estimate derivative roughness from the helper quad of each hit.
        q = np.floor(coords[sel] * 0.5) * 2 + 0.5
        base = norm(weights(q) @ n[face])
        dx = norm(weights(q + [1, 0]) @ n[face]) - base
        dy = norm(weights(q + [0, 1]) @ n[face]) - base
        rough = np.minimum(1, max(0.0525, v["roughness"]) + np.maximum(abs(dx), abs(dy)).max(1))
        rows.append((sel, w @ p[face], w @ world[face], norm(w @ n[face]), w @ wn[face], rough))
    return tuple(np.concatenate(x) for x in zip(*rows))


def shadow(d, v, world, wn):
    data = d["surface"]["shadow"]
    texels = decode(data["bytes"], "<u4").reshape(data["height"], data["width"])
    pos = world + wn * v["directionalLightShadows[0].shadowNormalBias"]
    projected = np.c_[pos, np.ones(len(pos))] @ mat(v["directionalShadowMatrix[0]"])
    tex = projected[:, :2] * v["directionalLightShadows[0].shadowMapSize"] + 0.5
    frac = tex - np.floor(tex)
    xy = np.floor(tex).astype(int) - [data["x"], data["y"]]
    z = projected[:, 2] + v["directionalLightShadows[0].shadowBias"]
    assert (xy.min(0) > 2).all() and (xy.max(0) < np.array(texels.shape[::-1]) - 2).all(), (xy.min(0), xy.max(0))
    # PCF soft shadow taps, including the interpolated outer border.
    acc = np.zeros(len(xy))
    for j in (-2, -1, 0, 1):
        for k in (-2, -1, 0, 1):
            w = np.where(np.array([j, k]) == -2, 1 - frac, np.where(np.array([j, k]) == 1, frac, 1))
            acc += (z <= texels[xy[:, 1] + k, xy[:, 0] + j] / 2**32) * w.prod(1)
    return acc / 9


def reflected_field(d, v, point, normal):
    """Indirect irradiance with the room probe cuboid and octahedral visibility."""
    basis = np.column_stack((np.ones(len(point)), normal))
    fallback = np.maximum(0, basis @ np.array(v["slfFallback[0]"]))
    total = fallback.copy()
    src, sh, mom = [
        decode(d["surface"][key]).reshape(-1, 4) for key in ("slfPositions", "slfCoefficients", "slfMoments")
    ]
    for region in range(16):
        p = point
        ax = v["slfRegionAxis[0]"][region]
        if ax[2] > 0.5:
            assert ax == [0, 1, 1, 1]
            frame = v["slfRegionFrame[0]"][region]
            p = point - frame[:3]
            p[:, 1] -= p[:, 2] * frame[3]
        lo, hi = (np.array(v["slfRegion" + key + "[0]"][region]) for key in ("Min", "Max"))
        t = sat(np.maximum(lo - p, p - hi).max(1) / 0.25)
        if (t == 1).all():
            continue
        # No other probe volume has support here. Its weight cancels.
        assert region == 7
        mix = 1 - t * t * (3 - 2 * t)
        w = sat(2 * (p - lo) / (hi - lo) - 0.5)
        x = np.zeros_like(point)
        total_weight = np.zeros(len(point))
        for k in range(8):
            j = region * 8 + k
            if src[j, 3] < 0.5:
                continue
            weight = np.where((k >> np.arange(3)) & 1, w, 1 - w).prod(1)
            if not weight.any():
                continue
            off = point + normal * 0.035 - src[j, :3]
            rel = norm(off)
            octant = rel / np.abs(rel).sum(1, keepdims=True)
            uv = np.where(
                octant[:, 2:] < 0,
                (1 - np.abs(octant[:, 1::-1])) * np.where(octant[:, :2] < 0, -1, 1),
                octant[:, :2],
            )
            grid = (0.5 * uv + 0.5) * 8 - 0.5
            corner = np.floor(grid).astype(int)
            a = grid - corner
            moments = np.zeros_like(uv)
            for i in range(2):
                for l in range(2):
                    ix = corner[:, 0] + i
                    iy = corner[:, 1] + l
                    iy = np.where((ix < 0) | (ix >= 8), 7 - iy, iy)
                    ix = np.where(ix < 0, -1 - ix, np.where(ix >= 8, 15 - ix, ix))
                    ix = np.where((iy < 0) | (iy >= 8), 7 - ix, ix)
                    iy = np.where(iy < 0, -1 - iy, np.where(iy >= 8, 15 - iy, iy))
                    moments += mom[64 * j + ix + 8 * iy, :2] * np.prod(np.where([i, l], a, 1 - a), 1, keepdims=True)
            var = np.maximum(0.0001, moments[:, 1] - moments[:, 0] ** 2)
            vis = var / (var + np.maximum(np.linalg.norm(off, axis=1) - moments[:, 0], 0) ** 2)
            weight *= vis**3 * np.maximum(0.05, (1 - dot(normal, rel)) * 0.5) ** 2
            total_weight += weight
            x += np.maximum(0, basis @ sh[4 * j : 4 * j + 4, :3]) * weight[:, None]
        total = x / np.maximum(1e-6, total_weight[:, None]) * mix[:, None] + fallback * (1 - mix[:, None])
    return total


def sky(tex, d, r):
    """Three r164 cubeUV faces and mip tiles, using the captured environment."""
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
    u = np.select([xf, zf], [np.where(x > 0, z, -z), np.where(z > 0, -x, x)], -x)
    v = np.where(xf | zf, y, np.where(y > 0, -z, z))
    uv = 0.5 + 0.5 * np.column_stack([u, v]) / abs(d).max(1, keepdims=True)

    def sample(k):
        size = 2 ** np.maximum(k, 4)
        p = uv * (size - 2)[:, None] + 0.5
        px = p[:, 0] + (face % 3) * size + np.maximum(4 - k, 0) * 48
        py = p[:, 1] + (face >= 3) * size + 4 * (256 - size)
        i, j = np.floor(px).astype(int), np.floor(py).astype(int)
        a, b = (px - i)[:, None], (py - j)[:, None]
        assert i.min() >= 0 and j.min() >= 0 and i.max() + 1 < 768 and j.max() + 1 < 1024
        return (tex[j, i] * (1 - a) + tex[j, i + 1] * a) * (1 - b) + (
            tex[j + 1, i] * (1 - a) + tex[j + 1, i + 1] * a
        ) * b

    a = (level - np.floor(level))[:, None]
    return sample(np.floor(level)) * (1 - a) + sample(np.ceil(level)) * a


def pane(root, d, ids, i, tex, omit_mirror):
    sel, pos, world, n, wn, r = raster(root, d, ids, i, omit_mirror)
    assert len(set(sel)) == len(sel)
    v = d["lateInputs"][str(i)]["values"]
    assert v["diffuse"] == v["emissive"] == [0, 0, 0] and v["metalness"] == 0
    assert v["specularColor"] == [1, 1, 1] and v["envMapRotation"] == [1, 0, 0, 0, 1, 0, 0, 0, 1]
    assert v["receiveShadow"] and v["slfReady"] and v["roughness"] < 0.0525
    eye = norm(-pos)
    cosine = dot(n, eye)
    rate = sat(0.97 - 0.99 * (1 - sat(abs(cosine))) ** 5)
    nv = sat(cosine)
    f90 = v["specularIntensity"]
    f0 = ((v["ior"] - 1) / (v["ior"] + 1)) ** 2 * f90

    def glossy(l, rgb):
        # Three r164 direct GGX. All six draws share this dielectric.
        h = norm(l + eye)
        nl = sat(dot(n, l))
        nh = sat(dot(n, h))
        vh = sat(dot(eye, h))
        F = f0 + (f90 - f0) * np.exp2((-5.55473 * vh - 6.98316) * vh)
        a2 = r**4
        vis = 0.5 / np.maximum(nv * np.sqrt(a2 + (1 - a2) * nl**2) + nl * np.sqrt(a2 + (1 - a2) * nv**2), 1e-6)
        ndf = a2 / (np.pi * (nh**2 * (a2 - 1) + 1) ** 2)
        return (nl * F * vis * ndf)[:, None] * rgb

    vis = shadow(d, v, world, wn)
    direct = glossy(np.array(v["directionalLights[0].direction"]), v["directionalLights[0].color"] * vis[:, None])
    for name in ["pointLights[" + str(j) + "]" for j in range(7)] + ["spotLights[0]"]:
        delta = v[name + ".position"] - pos
        length = np.linalg.norm(delta, axis=1)
        if length.min() > v[name + ".distance"]:
            continue
        assert name.startswith("point") and v[name + ".decay"] == 2
        rgb = (sat(1 - (length / v[name + ".distance"]) ** 4) ** 2 / np.maximum(0.01, length**2))[:, None] * v[
            name + ".color"
        ]
        direct += glossy(norm(delta), rgb)
    # The pane is black. No diffuse or emissive term remains.
    R = r[:, None] * [-1, -0.0275, -0.572, 0.022] + [1, 0.0425, 1.04, -0.04]
    A = np.minimum(R[:, 0] ** 2, np.exp2(-9.28 * nv)) * R[:, 0] + R[:, 1]
    fab = A[:, None] * [-1.04, 1.04] + R[:, 2:]
    single = f0 * fab[:, 0] + f90 * fab[:, 1]
    ems = 1 - fab.sum(1)
    avg = f0 + (1 - f0) * 0.047619
    multi = single * avg / (1 - ems * avg) * ems
    rotation = mat(v["viewMatrix"])[:3, :3].T
    irr = reflected_field(d, v, world, norm(n @ rotation))
    reflected = norm(((2 * cosine[:, None] * n - eye) * (1 - r[:, None] ** 2) + n * r[:, None] ** 2) @ rotation)
    env = sky(tex, reflected, r) * v["envMapIntensity"]
    radiance = env * single[:, None]
    return dict(
        sel=sel,
        depth=pos[:, 2],
        rate=rate,
        sky=radiance,
        source=direct + irr / np.pi * multi[:, None] + radiance,
    )


def prepare(root, *, omit_mirror=False):
    """Compute coverage and light per fragment without reading the destination."""
    root = Path(root)
    d, ids = load(root)
    pm = d["surface"]["pmrem"]
    assert (pm["width"], pm["height"]) == (768, 1024)
    tex = decode(pm["bytes"]).reshape(1024, 768, 4)[:, :, :3]
    return {k: pane(root, d, ids, k, tex, omit_mirror) for k in LAYERS}


def compose(layers, before, *, omit_sky=False, omit_reflection=False):
    """Return predicted post-draw RGB(A) arrays in the order of mainAddresses."""
    out = {}
    dst = np.array(before, dtype=float, copy=True)
    assert dst.shape in ((1718, 4), (1718, 3))
    for i in LAYERS:
        row = layers[i]
        sel = row["sel"]
        dst[sel, :3] *= row["rate"][:, None]
        if not omit_reflection:
            dst[sel, :3] += row["source"] - (row["sky"] if omit_sky else 0)
        out[i] = dst.copy()
    return out
