"""Test whether the stair has any direct sightline to a proposed roof pane.
Run from the repository root. No scenes are saved or rendered.
"""

import csv
import math
import runpy
import sys

from mathutils import Vector

sys.argv.extend(["--clear", "--quick"])
s = runpy.run_path("artwork/concepts/coastal-home/2026-12-29-sightlines/sight.py")
s["args"].append("--passage")
out = s["out"]
m = s["m"]
panes = [obj for obj in s["g"]["lanterns"] if obj.data.materials[0] == m["MAT"]["pane"]]
assert len(panes) == 6 and not set(panes).intersection(s["all_objects"])
# Exclude the new planting and all potentially transparent objects, as earlier.
# Keep the bronze edges. Use the same surrounding building as the stair study.
opaque = s["tree"](s["all_objects"])
with (out / "route.csv").open() as file:
    views = [
        (
            r["station"],
            r["offset_m"],
            Vector((float(r["eye_x"]), -float(r["eye_z"]), float(r["eye_y"]))),
        )
        for r in csv.DictReader(file)
    ]
assert len(views) == 9
views.extend(
    (name, 0, Vector(s["views"][name][0])) for name in ["south", "north", "gate"]
)


def surface(obj):
    # Probe both slopes' broad faces and all four edges, including corners.
    pts = []
    for poly in obj.data.polygons:
        assert len(poly.vertices) == 4
        a, b, c, d = [obj.matrix_world @ obj.data.vertices[k].co for k in poly.vertices]
        assert ((b - a) - (c - d)).length < 1e-4
        u, v = b - a, d - a
        nu, nv = math.ceil(u.length / 0.005), math.ceil(v.length / 0.005)
        for i in range(nu + 1):
            p = a + (i / nu) * u
            pts.extend(p + (j / nv) * v for j in range(nv + 1))
    return pts


def label(obj):
    middle = sum((obj.matrix_world @ Vector(p) for p in obj.bound_box), Vector()) / 8
    wells = s["g"]["wells"]
    name = min(wells, key=lambda k: (middle - Vector(wells[k])).length)
    return name, "+" if middle.x > wells[name][0] else "-"


with (out / "panes.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(
        ["well", "slope_x", "station", "side_m", "samples", "clear", "min_gap_m"]
    )
    for pane in sorted(panes, key=label):
        points = surface(pane)
        for station, offset, eye in views:
            clear = 0
            gap = math.inf
            for p in points:
                d = p - eye
                # Ignore near-coincident hits within 2 mm at the receiving end.
                distance = opaque.ray_cast(eye, d.normalized(), d.length - 0.002)[3]
                if distance is None:
                    clear += 1
                else:
                    gap = min(gap, d.length - distance)
            w.writerow(
                [*label(pane), station, offset, len(points), clear, round(gap, 5)]
            )
            print(
                "SIGHT",
                *label(pane),
                station,
                offset,
                len(points),
                clear,
                round(gap, 5),
                flush=True,
            )
        f.flush()

# Only trace the return path where a pane can actually be seen.
# Use every pixel centre of the existing reference views. Exclude any
# camera ray occluded by either version of the plants or another solid.
with (out / "panes.csv").open() as f:
    records = list(csv.DictReader(f))
    apparent = {r["station"] for r in records if int(r["clear"])}
    assert apparent == {"gate", "north", "south"}
pane_tree = s["tree"](panes)
blade = s["tree"](s["blade"])
full = s["full"]


def bounce(name, h):
    w = h * 36 // 25
    eye, rot, half = s["point"](name)
    right = rot @ Vector((2 * half / h, 0, 0))
    down = rot @ Vector((0, -2 * half / h, 0))
    start = rot @ Vector((-(w - 1) * half / h, (h - 1) * half / h, -1))
    seen = full_only = blade_only = both = 0
    for j in range(h):
        line = start + down * j
        for i in range(w):
            ray = (line + right * i).normalized()
            hit, n, _, depth = pane_tree.ray_cast(eye, ray)
            if hit is None:
                continue
            if any(
                bvh.ray_cast(eye, ray, depth)[0] is not None
                for bvh in (opaque, full, blade)
            ):
                continue
            seen += 1
            reflected = ray.reflect(n).normalized()
            point = hit + reflected * 0.0005
            a, b = [bvh.ray_cast(point, reflected)[3] for bvh in (full, blade)]
            if a is None and b is None:
                continue
            near = min(
                (bvh.ray_cast(point, reflected)[3] or math.inf)
                for bvh in (opaque, pane_tree)
            )
            fa = a is not None and a < near
            fb = b is not None and b < near
            if fa and fb:
                both += 1
            elif fa:
                full_only += 1
            elif fb:
                blade_only += 1
    return [name, w, h, seen, both, full_only, blade_only, full_only + blade_only]


with (out / "bounce.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(
        [
            "view",
            "width",
            "height",
            "clear",
            "both",
            "full_only",
            "blade_only",
            "changed",
        ]
    )
    for name in sorted(apparent):
        for height in [1000, 2000] if name == "gate" else [500, 1000]:
            result = bounce(name, height)
            print("RETURN", result, flush=True)
            writer.writerow(result)
            f.flush()
