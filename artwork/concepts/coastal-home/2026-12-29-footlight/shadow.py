"""Can a leaf invisible over the stair wall still cast a visible shadow?
Read-only scene study. Run from the repo root as in README.md.
"""

import csv
import runpy
import subprocess
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# Reuse the exact proposed garden, camera convention and two leaf drawings.
root = Path("artwork/concepts/coastal-home")
sys.argv.extend(["--clear", "--quick"])
s = runpy.run_path(str(root / "2026-12-29-sightlines/sight.py"))
out = s["out"]
plants, blades = s["plants"], s["blade"]
objects = list(dict.fromkeys(plants + blades))
steps = [17, 16.5, 16]
keys = {station: f"900,{13.2 + (17 - station) * 0.5}" for station in steps}
keys["south"] = keys[16.5]

# Rebuild the same walk's wind inputs in the output directory. No asset edits.
pieces = []
for obj in objects:
    mesh = obj.data
    shape = np.zeros((len(mesh.vertices), 5), dtype=np.float32)
    shape[:, :3] = [tuple(v.co) for v in mesh.vertices]
    for loop in mesh.loops:
        shape[loop.vertex_index, 3] = mesh.uv_layers.active.data[loop.index].uv.x
    kind = obj.name.split("_")[-1]
    shape[:, 4] = (
        0 if kind == "wood" else 2 if kind in ("silver", "sage", "flowers") else 1
    )
    pieces.append(shape)
roots = np.vstack(pieces)
roots.tofile(out / "roots.bin")
subprocess.run(
    [
        "node",
        str(root / "2026-12-29-uphill/lean.mjs"),
        str(out),
        *dict.fromkeys(keys.values()),
    ],
    check=True,
)


# Keep all camera-visible solid meshes even beyond the stair, with no
# bounding-box cuts on sunlight or camera rays. Treat glass as clear.
def solids():
    verts, faces = [], []
    for obj in s["all_objects"]:
        m = obj.matrix_world
        base = len(verts)
        verts.extend(m @ v.co for v in obj.data.vertices)
        faces.extend(tuple(base + i for i in f.vertices) for f in obj.data.polygons)
    print("STATIC", len(verts), len(faces), flush=True)
    return BVHTree.FromPolygons(verts, faces)


opaque = solids()


def leaves(key):
    moved = (
        roots[:, :3]
        if key == "still"
        else np.fromfile(out / (key + ".bin"), dtype=np.float32).reshape(-1, 3)
    )
    assert moved.shape == roots[:, :3].shape and np.isfinite(moved).all()
    travel = np.linalg.norm(moved - roots[:, :3], axis=1)
    assert travel[roots[:, 3] == 0].max() == 0
    first = 0
    for obj in objects:
        stop = first + len(obj.data.vertices)
        obj.data.vertices.foreach_set("co", moved[first:stop].ravel())
        obj.data.update()
        first = stop
    bpy.context.view_layer.update()
    return (s["tree"](plants), s["tree"](blades), round(1000 * float(travel.max()), 2))


# The low evening summer sun points toward the coast. Long shadows reach
# inland toward the camera. Winter gives the same test from a different side.
angles = {
    (6, 420),
    (6, 780),
    (6, 900),
    (6, 1080),
    (6, 1170),
    (12, 480),
    (12, 720),
    (12, 900),
    (12, 990),
}
suns = []
with (out / "sun.csv").open() as f:
    for row in csv.DictReader(f):
        if (int(row["date"][5:7]), int(row["minute"])) not in angles:
            continue
        sun = Vector(tuple(float(row[k]) for k in "xyz")).normalized()
        assert sun.z > 0
        suns.append(
            (row["date"], int(row["minute"]), round(float(row["altitude"]), 2), sun)
        )
assert len(suns) == len(angles)


def samples(station, side, h, full, blade):
    if station != "south":
        eye = Vector((0.2, -27.6, 8.25)).lerp(
            Vector((0.2, -25.3, 6.96)), (station - 15) / 5
        )
        eye += Vector((side, 0, 0.2))
        s["views"]["back"] = (eye, (-0.3, -5.4, 9.75), 73)
    eye, rot, half = s["point"]("south" if station == "south" else "back")
    w = h * 36 // 25
    right = rot @ Vector((2 * half / h, 0, 0))
    down = rot @ Vector((0, -2 * half / h, 0))
    start = rot @ Vector((-(w - 1) * half / h, (h - 1) * half / h, -1))
    possible = direct = 0
    points = np.empty((w * h, 6), dtype=np.float32)
    count = 0
    for j in range(h):
        line = start + down * j
        for i in range(w):
            ray = line + right * i
            pos, n, _, distance = opaque.ray_cast(eye, ray)
            a = full.ray_cast(eye, ray)[3]
            b = blade.ray_cast(eye, ray)[3]
            possible += a is not None
            if (a is not None and (distance is None or a < distance)) or (
                b is not None and (distance is None or b < distance)
            ):
                direct += 1
                continue
            if pos is None:
                continue
            if n.dot(ray) > 0:
                n.negate()
            points[count, :3] = pos
            points[count, 3:] = n
            count += 1
    assert possible > 0 and count > 0
    return w, possible, direct, points[:count]


def shadows(points, sun, full, blade):
    # A normal oriented towards the eye must see the sun too. Use the union
    # of the two tree extents as a broad phase, with 1 cm of extra room.
    p = points[:, :3]
    toward = np.array(sun, dtype=np.float64)
    t0 = (lo - p) / toward
    t1 = (hi - p) / toward
    front = (points[:, 3:] * toward).sum(axis=1) > 0
    reaches = (np.minimum(t0, t1).max(axis=1) <= np.maximum(t0, t1).min(axis=1)) & (
        np.maximum(t0, t1).min(axis=1) > 0
    )
    test = p[reaches & front]
    raw = blocked = both = a_only = b_only = no_buildings = skip_near = 0
    for hit in test:
        start = Vector(hit) + sun * 0.0005
        a = full.ray_cast(start, sun)[3] is not None
        b = blade.ray_cast(start, sun)[3] is not None
        if not (a or b):
            continue
        raw += 1
        if a != b:
            # First remove all static shadows, then let any occluder within
            # 5 mm of the receiver go. This tests self intersection.
            no_buildings += 1
            skip_near += opaque.ray_cast(Vector(hit) + sun * 0.005, sun)[3] is None
        if opaque.ray_cast(start, sun)[3] is not None:
            blocked += 1
        elif a and b:
            both += 1
        elif a:
            a_only += 1
        else:
            b_only += 1
    assert raw == blocked + both + a_only + b_only
    return [
        len(test),
        raw,
        blocked,
        both,
        a_only,
        b_only,
        no_buildings,
        skip_near,
        a_only + b_only,
    ]


fields = [
    "station",
    "side_m",
    "width",
    "height",
    "wind_minute",
    "seconds",
    "max_mm",
    "sun_date",
    "sun_minute",
    "altitude",
    "projected_full",
    "direct_union",
    "receivers",
    "candidates",
    "intercepts",
    "also_blocked",
    "both",
    "full_only",
    "blade_only",
    "delta_without_static",
    "delta_skip_5mm",
    "changed",
]
with (out / "shadow.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(fields)
    for station in ["south", *steps]:
        for wind in ["still", keys[station]]:
            full, blade, mm = leaves(wind)
            bounds = np.array(
                [
                    tuple(obj.matrix_world @ Vector(p))
                    for obj in objects
                    for p in obj.bound_box
                ]
            )
            lo, hi = bounds.min(axis=0) - 0.01, bounds.max(axis=0) + 0.01
            if station == "south":
                cases = [(0, 250), (0, 500)]
            else:
                cases = [(-0.4, 250), (0, 250), (0.4, 250), (0, 500)]
            if wind != "still" and station != "south":
                cases.append((0, 1000))
            for side, h in cases:
                width, possible, direct, points = samples(station, side, h, full, blade)
                rows = []
                for date, minute, alt, sun in suns:
                    counts = shadows(points, sun, full, blade)
                    label = wind.split(",") if wind != "still" else ["still", ""]
                    row = [
                        station,
                        side,
                        width,
                        h,
                        *label,
                        mm,
                        date,
                        minute,
                        alt,
                        possible,
                        direct,
                        len(points),
                        *counts,
                    ]
                    w.writerow(row)
                    rows.append(counts)
                f.flush()
                print(
                    "VIEW",
                    station,
                    side,
                    h,
                    wind,
                    possible,
                    direct,
                    len(points),
                    np.sum(rows, axis=0),
                    flush=True,
                )
                if station == "south":
                    assert direct > 0 and any(row[-1] > 0 for row in rows)
                    assert shadows(points, suns[2][3], full, full)[-1] == 0
