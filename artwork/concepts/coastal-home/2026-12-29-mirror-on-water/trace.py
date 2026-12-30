"""Inspect the two largest reflection errors in the archived packets.
Assume a 1/256-pixel snap to test sensitivity. Neither driver's actual
rounding, clipping precision nor tie rule is inferred by this probe.
"""

import base64, json, os
from pathlib import Path
import numpy as np

base = Path(os.environ["CAPTURES"])
wind = Path(os.environ["WINDS"])


def decode(raw, kind=np.float32):
    return np.frombuffer(base64.b64decode(raw), dtype=kind)


def matrix(raw):
    return np.array(raw).reshape(4, 4).T


def near_clip(triangle):
    # The captured matrices use WebGL clip space with near z = -w.
    poly = []
    for a, b in zip(np.roll(triangle, 1, axis=0), triangle):
        u, v = a[2] + a[3], b[2] + b[3]
        if (u < 0) != (v < 0):
            poly.append((a * v - b * u) / (v - u))
        if v >= 0:
            poly.append(b)
    return np.array(poly)


def margin(poly, center):
    # Signed Euclidean distances to all edges of a convex polygon.
    a = np.roll(poly, 1, axis=0)
    d = poly - a
    area = np.sum(a[:, 0] * poly[:, 1] - a[:, 1] * poly[:, 0])
    lens = np.linalg.norm(d, axis=1)
    if not area or min(lens) == 0:
        return -np.inf
    return np.min(
        np.sign(area)
        * (d[:, 0] * (center[1] - a[:, 1]) - d[:, 1] * (center[0] - a[:, 0]))
        / lens
    )


def project(vertices):
    return 192 + 192 * vertices[:, :2] / vertices[:, 3:4]


def trace(folder):
    directory = base / folder / "captures"
    live = np.fromfile(directory / "0.depth", np.float32)

    def read(api, mode):
        return np.fromfile(wind / f"forward-{api}-{mode}-{folder}-0.bin", np.float32)

    trial = read("gpu", "both")
    k = np.abs(live - trial).argmax()
    assert np.count_nonzero(np.abs(live - trial) > 0.001) == 1
    center = np.array([k % 384, k // 384]) + 0.5
    print(folder, "center", center, "reference", live[k], "comparison", trial[k])
    for api in ["gl", "gpu"]:
        print(api, "combined", read(api, "control")[k], "split", read(api, "split")[k])
    frame = json.loads((directory / "0.json").read_bytes())
    projection = matrix(frame["projection"])
    found = []
    cache = {}
    for index, draw in enumerate(frame["draws"]):
        if not draw["write"]:
            continue
        assert "other" not in draw["flags"]
        n = draw["geometry"]
        if n not in cache:
            src = frame["arrays"][n]
            pos = decode(src["positions"]).reshape((-1, 3))
            ids = (
                decode(src["index"], np.uint32) if src["index"] else np.arange(len(pos))
            )
            cache[n] = (np.column_stack((pos, np.ones(len(pos)))), ids)
        vertices, ids = cache[n]
        faces = ids[draw["start"] : draw["start"] + draw["count"]].reshape((-1, 3))
        instances = (
            decode(draw["matrices"]).reshape((-1, 16))
            if draw["matrices"]
            else [np.eye(4)]
        )
        for instance, local in enumerate(instances):
            view = matrix(draw["transform"]) @ matrix(local)
            clip = vertices @ (projection @ view).T
            pix = project(clip)
            # Coarse filter only. Keep any primitives crossing the eye plane.
            if np.min(clip[:, 3]) > 0 and (
                np.any(pix.min(0) > center + 0.5) or np.any(pix.max(0) < center - 0.5)
            ):
                continue
            q = pix[faces]
            keep = np.all(
                (q.min(1) <= center + 0.5) & (q.max(1) >= center - 0.5), axis=1
            )
            if np.min(clip[:, 3]) <= 0:
                keep |= clip[:, 3][faces].min(1) <= 0
            for tri in np.flatnonzero(keep):
                v = clip[faces[tri]]
                clipped = near_clip(v)
                if len(clipped) < 3 or np.any(clipped[:, 3] <= 0):
                    continue
                poly = project(clipped)
                u = project(v)
                mat = np.column_stack((u, np.ones(3)))
                sign = np.sign(np.linalg.det(mat))
                if sign == 0 or (
                    draw["side"] != 2 and sign != (1 if draw["side"] == 0 else -1)
                ):
                    continue
                # Retain edges on either side, including the original clipped face.
                error = margin(poly, center)
                if error < -0.01:
                    continue
                depth = (0.5 + 0.5 * v[:, 2] / v[:, 3]) @ np.linalg.solve(
                    mat.T, [*center, 1]
                )
                if not -0.001 < depth < min(1, max(0.01, trial[k] + 0.001)):
                    continue
                snapped = np.round(256 * poly) / 256
                delta = margin(snapped, center)
                found.append(
                    (depth, index, n, tri, instance, error, delta, poly, clipped)
                )
    for d, j, n, t, instance, dist, after, poly, clip in sorted(
        found, key=lambda s: s[0]
    )[:3]:
        print(
            f"draw {j} geometry {n} triangle {t} instance {instance} depth {d:.9f} margin {dist:.9f} snapped {after:.9f}"
        )
        print("points", poly.tolist())
        print(
            "distance to snap threshold",
            float(np.min(abs(np.mod(poly * 256, 1) - 0.5)) / 256),
        )
        print(
            "strict interior samples on a 2 by 2 grid",
            sum(
                int(margin(poly, center + [x, y]) > 0)
                for x in (-0.25, 0.25)
                for y in (-0.25, 0.25)
            ),
        )


for folder in ("posed", "other"):
    trace(folder)
