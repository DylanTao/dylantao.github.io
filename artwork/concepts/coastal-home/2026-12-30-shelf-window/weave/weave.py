"""Y21, compose the delivered sheer fabric over a linear RGB input. No reference color in build()."""

from pathlib import Path
import hashlib, json, base64
import numpy as np


def normalized(x):
    return x / np.linalg.norm(x, axis=-1, keepdims=True)


def dot(x, y):
    return np.sum(x * y, axis=-1)


def cross(x, y):
    return x[..., 0] * y[..., 1] - x[..., 1] * y[..., 0]


def smooth(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def projected(folder):
    root = folder / "2026-12-30-glass-final/live2/captures"
    meta = json.loads((root / "frames.json").read_text())
    assert not meta["errors"]
    d = meta["data"][0]
    front = np.fromfile(folder / "2026-12-30-shelf-front/fields.bin", "<f4").reshape(-1, 40)
    ids = np.asarray(d["mainAddresses"])
    assert np.array_equal(ids, front[:, 1] + 640 * front[:, 2]) and len(ids) == 1718
    c = d["lateInputs"]["5"]
    assert c["side"] == 2 and c["start"] == 0 and c["group"] is None and c["count"] is None
    assert c["blend"] == [204, 205, 200, 201] and c["material"] == "coastal sheer voile"
    u = c["values"]

    def attr(k):
        return np.fromfile(root / f"0-later5-{k}.bin", "<f4").reshape(-1, c["attributes"][k]).astype(float)

    faces = np.fromfile(root / "0-later5-idx.bin", "<u4").reshape(-1, 3)
    mat = lambda k: np.asarray(u[k]).reshape(4, 4)
    tr = lambda v, m: v @ m[:3, :3] + m[3, :3]
    mv, view = mat("modelViewMatrix"), mat("viewMatrix")
    pos = attr("position")
    vp = tr(pos, mv)
    wp = tr(pos, mat("modelMatrix"))
    normal = normalized(attr("normal") @ np.reshape(u["normalMatrix"], (3, 3)))
    tangent = attr("sheerTangent") @ mv[:3, :3]
    uv = attr("uv")
    clip = np.c_[vp, np.ones(len(vp))] @ mat("projectionMatrix")
    assert (clip[:, 3] > 0).all()
    xy = (1 + clip[:, :2] / clip[:, 3:4]) * [320, 180]
    z = tr(front[:, 4:7], view)[:, 2]
    coords = np.stack([ids % 640, ids // 640], 1) + 0.5
    shadowMat = mat("directionalShadowMatrix[0]")
    bias = normal @ view[:3, :3].T
    bias *= np.where((bias @ shadowMat[:3, 2])[:, None] > 0, -1, 1)
    fragments = []
    for faceId, face in enumerate(faces):
        a, b, e = xy[face]
        area = cross(b - a, e - a)
        s, t, r = np.round(xy[face] * 256) / 256
        k = cross(t - s, r - s)
        if not k or not area:
            continue
        l = cross(coords - s, r - s) / k
        h = cross(t - s, coords - s) / k
        sel = np.flatnonzero((l >= 0) & (h >= 0) & (l + h <= 1))
        if not len(sel):
            continue

        def weights(p):
            f = cross(p - a, e - a) / area
            g = cross(b - a, p - a) / area
            q = np.stack([1 - f - g, f, g], 1) / clip[face, 3]
            return q / q.sum(1, keepdims=True)

        center = coords[sel]
        w = weights(center)
        assert ((w @ vp[face])[:, 2] > z[sel]).all()
        offsets = np.where(center.astype(int) % 2, -1, 1)
        neighbors = [weights(center + offsets * i) for i in np.eye(2)]
        n = normalized(w @ normal[face])
        footprint = sum(abs((m - w) @ uv[face]) for m in neighbors)
        rough = np.maximum.reduce([abs(n - normalized(m @ normal[face])) for m in neighbors]).max(1)
        fragments.append(
            dict(
                index=sel,
                tri=np.full(len(sel), faceId),
                position=w @ wp[face],
                eye=w @ vp[face],
                vnormal=n * np.sign(area),
                rough=rough,
                tangent=w @ tangent[face],
                fabric=w @ uv[face],
                spacing=footprint,
                bias=w @ bias[face],
            )
        )
    return d, u, {k: np.concatenate([f[k] for f in fragments]) for k in fragments[0]}


def bilinear(tex, x, y):
    h, w = tex.shape[:2]
    x, y = np.clip(x, 0, w - 1), np.clip(y, 0, h - 1)
    i, j = x.astype(int), y.astype(int)
    m, n = np.minimum(i + 1, w - 1), np.minimum(j + 1, h - 1)
    a, b = (x - i)[:, None], (y - j)[:, None]
    return (1 - b) * ((1 - a) * tex[j, i] + a * tex[j, m]) + b * ((1 - a) * tex[n, i] + a * tex[n, m])


def lighting(archive, frame, u, geom, normal, rough):
    """Reuse texture sampling from the pinned glass-rear experiment, without its scoring code."""
    src = (archive / "2026-12-30-glass-rear/study.py").read_text()
    if (
        hashlib.sha256(src.encode()).hexdigest()
        != "6130c31ea8ab8220b27ed4946fa1d43d514adacc23bb2b1ba06eae04cb791ff6"
    ):
        raise ValueError("unexpected rear sampling source")

    def take(a, b):
        return src[src.index(a) : src.index(b)]

    body = take("def axis(", "def h2(")
    body += take("def probes()", "    region = 10").replace("def probes()", "def cage(region)")
    body += take('    lo, hi = axis("slfRegionMin")', "    cover = 1 - smooth")
    body += "    return result/np.maximum(1e-6,total[:,None])\n"
    body += (
        take("def pcf():", "# Lambertian and")
        .replace("interp(norm(-normals))", "bias")
        .replace("glass.bilinear", "bilinear")
    )
    env = dict(
        u=u,
        f=frame,
        point=geom["position"],
        worldN=normal,
        rough=rough,
        bias=geom["bias"],
        np=np,
        base64=base64,
        norm=normalized,
        dot=dot,
        bilinear=bilinear,
    )
    exec(compile(body, "rear sampling helpers", "exec"), env)
    return env


def regions(env):
    point = env["point"]
    axis = env["axis"]
    irr = np.zeros_like(point)
    denom = np.zeros((len(point), 1))
    active = []
    for i, (lo, hi) in enumerate(zip(axis("slfRegionMin"), axis("slfRegionMax"))):
        p = point
        direction = axis("slfRegionAxis")[i]
        if direction[2] > 0.5:
            assert list(direction) == [0, 1, 1, 1]
            frame = axis("slfRegionFrame")[i]
            p = point - frame[:3]
            p[:, 1] -= frame[3] * p[:, 2]
        support = 1 - smooth(np.maximum(lo - p, p - hi).max(1) / 0.25)
        if not support.any():
            continue
        assert direction[2] < 0.5
        active.append(i)
        d = (p - (lo + hi) / 2) / (hi - lo)
        wt = (support / (0.25 + dot(d, d)) ** 2)[:, None]
        denom += wt
        irr += env["cage"](i) * wt
    assert active == [6, 7]
    lo, hi = [axis(k)[7] for k in ["slfRegionMin", "slfRegionMax"]]
    assert ((point >= lo) & (point <= hi)).all()
    return irr / denom


def hash2(p):
    x, y = p.astype("f4").T
    angle = x * np.float32(127.1) + y * np.float32(311.7)
    return np.mod(np.sin(angle) * np.float32(43758.5453), 1)


def noise(uv, hash2):
    i = np.floor(uv)
    x, y = smooth(uv - i).T
    return (1 - y) * ((1 - x) * hash2(i) + x * hash2(i + [1, 0])) + y * (
        (1 - x) * hash2(i + [0, 1]) + x * hash2(i + 1)
    )


def shade(archive, frame, u, g, variant="physical"):
    point = g["position"]
    assert u["metalness"] == 0 and u["sheerStripe"][3] == 0 and u["slfReady"] == 1
    assert (-g["eye"][:, 2] < u["fogNear"]).all() and (dot(g["eye"], g["eye"]) > 0.64).all()
    assert np.array_equal(u["envMapRotation"], np.eye(3).ravel()) and u["envMapIntensity"] == 1
    V = normalized(-g["eye"])
    N = g["vnormal"]
    nv = np.clip(dot(N, V), 0, 1)
    rot = np.reshape(u["viewMatrix"], (4, 4))[:3, :3].T
    worldN = normalized(N @ rot)
    T = g["tangent"]
    T = normalized(T - dot(T, N)[:, None] * N)
    B = np.cross(N, T)
    yarn = u["sheerYarn"]
    rough = np.minimum(1, g["rough"] + u["roughness"])

    def gap(d):
        dz = abs(dot(d, N)) + 1e-4
        return np.maximum(0, 1 - yarn[0] * np.sqrt(1 + (dot(d, T) / dz) ** 2)) * np.maximum(
            0, 1 - yarn[1] * np.sqrt(1 + (dot(d, B) / dz) ** 2)
        )

    grain, hem, tape, top = u["sheerBands"]
    spacing = g["spacing"][:, 0]
    assert (spacing > 0.0036).all()
    uv = g["fabric"]
    assert (uv[:, 1] > hem + 0.002).all() and (uv[:, 1] < top - tape - 0.004).all()
    cloud = noise(uv / [0.07, 0.21] + [3, 11], hash2 if variant == "numpy" else gpu_hash)
    factor = 1 - 0.6 * grain * (cloud - 0.5) * (1 - smooth((spacing - 0.02) / 0.04))
    cover = 1 - gap(V) * (1 if variant == "flat" else factor)
    assert (cover >= 0.25).all()
    env = lighting(archive, frame, u, g, worldN, rough)
    for group in ["installLine", "installPoint"]:
        for rgb, lo, hi in zip(*[env["axis"](group + suffix) for suffix in ["Color", "Min", "Max"]]):
            if rgb[:3].any():
                assert (np.maximum(lo[:3] - point, point - hi[:3]).max(1) > 0.05).all()
    sun = env["pcf"]()
    irr = regions(env)
    color = np.array(u["diffuse"])
    sheen = np.array(u["sheenColor"])
    assert u["sheenRoughness"] == 0.5
    tint = u["sheerTransmission"] * color / color.max()
    fw = u["sheerForward"]
    a = u["sheerAnisotropy"]

    def direct(l, rgb):
        h = normalized(l + V)
        nl = dot(N, l)
        facing = np.maximum(0, nl)
        nh = np.clip(dot(N, h), 0, 1)
        vh = np.clip(dot(V, h), 0, 1)
        a2 = rough**4
        fresnel = 0.04 + 0.96 * np.exp2((-5.55473 * vh - 6.98316) * vh)
        vis = 0.5 / np.maximum(
            1e-6, nv * np.sqrt(a2 + (1 - a2) * facing**2) + facing * np.sqrt(a2 + (1 - a2) * nv**2)
        )
        ndf = a2 / (np.pi * (nh**2 * (a2 - 1) + 1) ** 2)
        reflect = facing[:, None] * rgb * (color / np.pi + (fresnel * vis * ndf)[:, None])
        charlie = 3 * np.maximum(1 - nh * nh, 0.0078125) ** 2 / np.pi
        neubelt = 1 / np.maximum(1, 4 * (facing + nv - facing * nv))
        gleam = (facing * charlie * neubelt)[:, None] * rgb * sheen
        lobe = (1 - fw) / np.pi + fw * (1 - a * a) / (2 * np.pi * (1 + a * a + 2 * a * dot(V, l)) ** 1.5)
        transmit = ((1 - gap(l)) * lobe * np.maximum(0, -nl) / cover)[:, None] * tint * rgb
        return reflect + transmit, gleam

    base, gleam = direct(
        np.array(u["directionalLights[0].direction"]), u["directionalLights[0].color"] * sun[:, None]
    )
    for name in [*[f"pointLights[{i}]" for i in range(7)], "spotLights[0]"]:
        vec = u[name + ".position"] - g["eye"]
        d2 = dot(vec, vec)
        flux = np.clip(1 - (d2 / u[name + ".distance"] ** 2) ** 2, 0, 1) ** 2 / np.maximum(0.01, d2)
        if not flux.any():
            continue
        assert "spot" not in name
        b, s = direct(normalized(vec), u[name + ".color"] * flux[:, None])
        base += b
        gleam += s

    # View-dependent sky, irradiance from behind the cloth and energy conservation.
    def sky(d, r):
        env["rough"] = np.broadcast_to(r, (len(point),))
        return env["environment"](d)

    v = normalized(V @ rot)
    reflected = normalized(
        (2 * dot(v, worldN)[:, None] * worldN - v) * (1 - rough[:, None] ** 2) + worldN * rough[:, None] ** 2
    )
    R = rough[:, None] * [-1, -0.0275, -0.572, 0.022] + [1, 0.0425, 1.04, -0.04]
    A = np.minimum(R[:, 0] ** 2, np.exp2(-9.28 * nv)) * R[:, 0] + R[:, 1]
    fab = A[:, None] * [-1.04, 1.04] + R[:, 2:]
    single = 0.04 * fab[:, 0] + fab[:, 1]
    ems = 1 - fab.sum(1)
    avg = 0.04 + 0.96 * 0.047619
    multi = single * avg / (1 - ems * avg) * ems
    base += (
        irr / np.pi * (color * (1 - single - multi)[:, None] + multi[:, None])
        + sky(reflected, rough) * single[:, None]
    )
    h = "hemisphereLights[0]."
    t = 0.5 - 0.5 * dot(N, u[h + "direction"])
    behind = (t[:, None] * u[h + "skyColor"] + (1 - t[:, None]) * u[h + "groundColor"]) / np.pi + sky(-worldN, 1)
    through = sky(-v, 0.65)
    if variant != "blocked":
        base += (1 - np.prod(1 - np.array(yarn))) * tint / cover[:, None] * ((1 - fw) * behind + fw * through)
    gleam += (
        irr
        * sheen
        * ((np.exp((-8.48 * 0.25 + 14.3 * 0.5 - 9.95) * nv + (1.97 * 0.25 - 3.27 * 0.5 + 0.72)) + 0.025) / np.pi)[
            :, None
        ]
    )
    color = base * (1 - 0.157 * sheen.max()) + gleam
    return g["index"], cover, color


def compose(bg, layers):
    out = bg.copy().astype(float)
    for i, a, rgb in zip(*layers):
        out[i, :3] = rgb * a + out[i, :3] * (1 - a)
    return out


def gpu_hash(p):
    """The offline integer lattice is hardware-specific and independent of the camera."""
    uv = p.astype(int)
    assert ((uv >= 0) & (uv < 32)).all() and np.array_equal(uv, p)
    table = np.frombuffer(
        base64.b64decode(json.loads(Path(__file__).with_name("hash.json").read_text())["f32"]), "<f4"
    ).reshape(32, 32)
    return table[uv[:, 1], uv[:, 0]].astype(float)


def build(folder, archive, variant="physical"):
    """Return the blend stream in draw order for the 1,718 main addresses."""
    frame, u, g = projected(Path(folder))
    return shade(Path(archive), frame, u, g, variant)
