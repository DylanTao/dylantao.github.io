"""Check the roof garden in the high-roof drawing. No .blend is saved."""

import csv
import math
import random
import runpy
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1 :]
out = Path(args[0]).resolve()
out.mkdir(exist_ok=True, parents=True)
sys.argv = ["blender", "--", "--views=", "--out=" + str(out), "--samples=20", "--expday=1.1", "--scale=65"]
m = runpy.run_path("bin/render_sea_front_massings.py")
scene = m["scene"]
m["show"]("stratum")
m["set_hour"]("day")
bpy.context.view_layer.update()

wells = {
    "study": (-10.4, -5.5, 10.8),
    "bedroom": (-7.2, -4.6, 9.6),
    "gym": (8.4, -6.3, 8.4),
}


def picture(stem, eye, target, fov):
    m["aim"]({"eye": eye, "target": target, "fov": fov})
    m["render"](out / (stem + ".png"))


def from_above(state):
    picture("south-" + state, (-3.9, -9.6, 15.2), (-9.0, -5.1, 10.3), 36)
    picture("gym-" + state, (11.1, -9.8, 11.5), (8.3, -6.1, 8.4), 38)


sys.path.insert(0, str(Path("bin").resolve()))
import coastal_flora as flora

link = scene.collection.objects.link
old = [o for o in scene.objects if o.name.startswith("core_flora_") and not o.hide_render]
rng = random.Random(922)
cols = {
    "sage": (0.23, 0.31, 0.15),
    "silver": (0.34, 0.44, 0.32),
    "wood": (0.21, 0.135, 0.073),
    "flowers": (0.71, 0.35, 0.16),
    "oats": (0.65, 0.46, 0.22),
    "grass": (0.42, 0.42, 0.18),
    "leaves": (0.22, 0.335, 0.10),
    "white": (0.94, 0.86, 0.57),
}
parts = {name: flora.Sway() for name in cols}
m["MAT"]["soil"] = m["flat"]("tan gravel", (0.37, 0.28, 0.19))
m["MAT"]["pane"] = m["flat"]("pitched glass", (0.085, 0.16, 0.18), 0.17, 0.29)


def frame(x, y, h):
    """The 80 x 120 cm frame of the reading study, with a 0.42 pitch."""
    z = h + 0.06
    link(m["box"]("curb", "bronze", (x - 0.4, y - 0.6, h), (x + 0.4, y + 0.6, z)))
    for side in (1, -1):

        def slope(kind, ya, yb, a, b, thickness, side=side):
            vs = [
                (x + side * u, y + v, z + 0.255 - 0.42 * u + t)
                for t in (-0.012, thickness)
                for u, v in ((a, ya), (b, ya), (b, yb), (a, yb))
            ]
            fs = [(0, 3, 2, 1), (4, 5, 6, 7)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
            link(m["make"]("lantern", kind, vs, fs))

        slope("pane", -0.59, 0.59, 0, 0.4, 0)
        for a, b in [(-0.6, -0.5865), (-0.0085, 0.0085), (0.5865, 0.6)]:
            slope("bronze", a, b, 0.022, 0.4, 0.009)
        slope("bronze", -0.6, 0.6, 0, 0.022, 0.015)
        for a, b in [(-0.6, -0.59), (0.59, 0.6)]:
            vs = [
                (x + side * u, y + v, z + w)
                for v in (a, b)
                for u, w in ((0, 0), (0.4, 0), (0.4, 0.085), (0, 0.248))
            ]
            fs = [(0, 3, 2, 1), (4, 5, 6, 7)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
            link(m["make"]("end", "bronze", vs, fs))
        xa, xb = sorted((x + side * 0.38, x + side * 0.4))
        link(m["box"]("eave", "bronze", (xa, y - 0.6, z), (xb, y + 0.6, z + 0.08)))


def clearance(p):
    return min(
        math.hypot(max(abs(p.x - x) - 0.4, 0), max(abs(p.y - y) - 0.6, 0))
        for x, y, z in wells.values()
        if abs(z - p.z) < 0.95
    )


def measure(objects):
    points = [obj.matrix_world @ v.co for obj in objects for v in obj.data.vertices]
    for key, (x, y, z) in wells.items():
        distances = [
            math.hypot(max(abs(p.x - x) - 0.4, 0), max(abs(p.y - y) - 0.6, 0))
            for p in points
            if abs(p.z - z) < 0.95 and abs(p.x - x) < 3 and abs(p.y - y) < 3
        ]
        yield key, sum(d < 0.001 for d in distances), round(min(distances), 3)


def check_faces(objects):
    # Conservative AABB test. Even the bounding box of a leaf must not
    # reach a 10 cm margin around the footprint within the frame height.
    hits = dict.fromkeys(wells, 0)
    for obj in objects:
        points = [obj.matrix_world @ v.co for v in obj.data.vertices]
        for face in obj.data.polygons:
            corners = [points[i] for i in face.vertices]
            x0, y0, z0 = map(min, zip(*corners))
            x1, y1, z1 = map(max, zip(*corners))
            for key, (x, y, z) in wells.items():
                if (
                    x0 <= x + 0.50
                    and x1 >= x - 0.50
                    and y0 <= y + 0.70
                    and y1 >= y - 0.70
                    and z0 <= z + 0.42
                    and z1 >= z - 0.001
                ):
                    hits[key] += 1
    return hits


def supports():
    # The drawing uses three pieces of solid stone as the new upper surfaces.
    solids = [
        o for o in m["OPTION_PARTS"]["stratum"] if o.name == "bed 2" or o.name.startswith("south canopy")
    ]
    vertices, faces = [], []
    for obj in solids:
        offset = len(vertices)
        vertices.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        obj.data.calc_loop_triangles()
        faces.extend(tuple(offset + i for i in tri.vertices) for tri in obj.data.loop_triangles)
    return BVHTree.FromPolygons(vertices, faces, all_triangles=True)


original = set(scene.objects)
for centre in wells.values():
    frame(*centre)
lanterns = set(scene.objects) - original
before = list(measure(old))
original_hits = check_faces(old)
roof = supports()
checks = []
geometry_only = "--geometry" in args
if not geometry_only:
    from_above("inherited")
first_pass = "--islands" in args

# Window the old flora out of the two study areas only.
for obj in old:

    def inside(p):
        return (-13.1 < p.x < -6.0 and -9.25 < p.y < -0.6 and p.z > 8.25) or (
            4.8 < p.x < 12.3 and -9.75 < p.y < -2.15 and p.z > 7.2
        )

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    matrix = obj.matrix_world
    discard = [v for v in bm.verts if inside(matrix @ v.co)]
    if discard:
        bmesh.ops.delete(bm, geom=discard, context="VERTS")
        obj.data = obj.data.copy()
        bm.to_mesh(obj.data)
    bm.free()


# A long strip follows the back of each ledge and narrows towards the glass.
# Controls are (y, left edge, right edge, planting height).
def drift(z, controls):
    def section(t):
        i = min(int(t), len(controls) - 2)
        a, b = controls[i : i + 2]
        return [x + (y - x) * (t - i) for x, y in zip(a, b)]

    length = controls[-1][0] - controls[0][0]
    n = int(length * 10)

    def pos(t, u):
        y, left, right, size = section(t)
        rim = min(1, t * 2, (len(controls) - 1 - t) * 2)
        x = left + (right - left) * u + (0.04 * math.sin(y * 6) + 0.035 * math.cos(y * 10 + xseed)) * rim
        depth = 0.092 * rim * (4 * u * (1 - u)) ** 0.72
        return x, y, z + depth - 0.002, size

    xseed = controls[0][1]
    rows = [pos((len(controls) - 1) * i / n, j / 8)[:3] for i in range(n + 1) for j in range(9)]
    for a, b, c in rows:
        hit = roof.ray_cast(Vector((a, b, 14)), Vector((0, 0, -1)))[0]
        if hit is None or abs(hit.z - z) > 0.001:
            print("MISS", a, b, z, hit, flush=True)
        checks.append(hit is not None and abs(hit.z - z) < 0.001)
    faces = [(i, i + 1, i + 10, i + 9) for i in range(9 * n) if i % 9 < 8]
    base = m["make"]("gravel edge", "soil", rows, faces)
    for poly in base.data.polygons:
        poly.use_smooth = True
    link(base)
    tree = BVHTree.FromPolygons(rows, faces)

    def ground(x, y):
        hit = tree.ray_cast(Vector((x, y, z + 0.4)), Vector((0, 0, -1)))[0]
        return max(z, hit.z) if hit else z

    for i in range(round(length * 42)):
        t = rng.uniform(0.02, len(controls) - 1.02)
        a = rng.random()
        x, y, zz, h = pos(t, a)
        if clearance(Vector((x, y, zz))) < 0.41:
            continue
        zz = ground(x, y)
        if h > 0.15 and rng.random() < 0.16 and 0.12 < a < 0.88 and zz > z + 0.03:
            size = h * rng.uniform(0.57, 1)
            if rng.random() < 0.53:
                flora.shrub(parts["sage"], parts["wood"], parts["flowers"], x, y, zz - 0.012, size, rng, True)
            else:
                flora.sagebrush(parts["silver"], parts["wood"], x, y, zz - 0.012, size, rng)
        else:
            flora.grass(parts["grass"], x, y, zz - 0.023, rng)
            if rng.random() < 0.16:
                flora.wild_oats(parts["oats"], x, y, zz - 0.023, rng)
        if i % 9 == 1 and 0.17 < a < 0.83:
            flora.daisy_drift(parts["leaves"], parts["white"], x, y, 0.18, 0.28, ground, rng, [], [])


# A bed only where the roof is level, with the mineral edge tapering away.
def patch(x, y, z, rx, ry, theta, height):
    ca, sa = math.cos(theta), math.sin(theta)

    def spot(a, r):
        edge = 1 + 0.09 * math.sin(3 * a + x) + 0.055 * math.cos(7 * a + y)
        u, v = rx * r * math.cos(a) * edge, ry * r * math.sin(a) * edge
        return (x + ca * u - sa * v, y + sa * u + ca * v, z + 0.004 + 0.078 * (1 - r * r))

    n = 38
    top = [(x, y, z + 0.082)] + [spot(i * math.tau / n, r) for r in (0.5, 0.86, 1.0) for i in range(n)]
    faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for j in (1, 1 + n):
        faces.extend((j + i, j + n + i, j + n + (i + 1) % n, j + (i + 1) % n) for i in range(n))
    base = m["make"]("sand", "soil", top, faces)
    link(base)
    for i in range(round(rx * ry * 21)):
        a = rng.random() * math.tau
        r = math.sqrt(rng.random()) * 0.88
        xx, yy, zz = spot(a, r)
        size = (1.0 - 0.63 * r) * rng.uniform(0.65, 1.15) * height
        if i % 3:
            flora.shrub(parts["sage"], parts["wood"], parts["flowers"], xx, yy, zz, size, rng, i % 2 == 1)
        else:
            flora.sagebrush(parts["silver"], parts["wood"], xx, yy, zz, size, rng)
    for i in range(round(rx * ry * 155)):
        xx, yy, zz = spot(rng.random() * math.tau, math.sqrt(rng.random()) * 0.95)
        flora.grass(parts["grass"], xx, yy, zz - 0.014, rng)
        if i % 17 == 0:
            flora.wild_oats(parts["oats"], xx, yy, zz - 0.021, rng)
    flora.daisy_drift(
        parts["leaves"], parts["white"], x, y, rx * 0.6, ry * 0.6, lambda a, b: z + 0.046, rng, [], []
    )


if first_pass:
    for spec in [
        (-11.68, -5.21, 10.8, 0.61, 1.80, 0.07, 0.61),
        (-10.21, -3.56, 10.8, 1.32, 0.52, -0.19, 0.53),
        (-9.25, -6.66, 10.8, 0.70, 1.15, -0.45, 0.41),
        (-7.16, -6.64, 9.6, 0.41, 0.85, -0.04, 0.45),
        (-7.17, -2.79, 9.6, 0.39, 0.77, 0.07, 0.47),
        (6.95, -6.55, 8.4, 0.57, 1.56, -0.16, 0.58),
        (8.4, -4.71, 8.4, 1.39, 0.58, -0.26, 0.55),
        (9.79, -6.92, 8.4, 0.63, 1.22, -0.22, 0.41),
    ]:
        patch(*spec)
else:
    drift(
        10.8,
        [
            (-8.52, -12.62, -12.53, 0.13),
            (-7.83, -12.7, -10.02, 0.57),
            (-7.22, -12.64, -9.76, 0.68),
            (-6.77, -12.51, -10.82, 0.33),
            (-5.93, -12.54, -11.21, 0.53),
            (-4.84, -12.71, -11.56, 0.62),
            (-4.00, -12.55, -10.17, 0.44),
            (-3.1, -12.46, -8.5, 0.68),
            (-2.36, -12.6, -8.35, 0.51),
            (-1.42, -12.38, -9.97, 0.54),
            (-0.74, -11.19, -11.16, 0.1),
        ],
    )
    drift(
        9.6,
        [
            (-8.45, -7.55, -7.45, 0.18),
            (-7.76, -7.72, -6.72, 0.54),
            (-6.22, -7.66, -7.04, 0.34),
            (-5.44, -7.69, -7.65, 0.10),
        ],
    )
    drift(
        9.6,
        [
            (-3.52, -7.64, -7.61, 0.15),
            (-2.78, -7.73, -6.97, 0.43),
            (-1.98, -7.66, -6.79, 0.32),
            (-1.23, -7.41, -7.37, 0.12),
        ],
    )
    drift(
        8.4,
        [
            (-9.15, 6.85, 6.92, 0.1),
            (-8.53, 5.71, 7.63, 0.32),
            (-7.9, 5.3, 8.46, 0.55),
            (-7.6, 5.58, 8.29, 0.51),
            (-6.79, 6.42, 7.48, 0.43),
            (-5.7, 6.55, 7.56, 0.58),
            (-4.85, 5.72, 9.09, 0.31),
            (-4.13, 6.65, 9.79, 0.67),
            (-3.4, 7.2, 10.10, 0.54),
            (-2.5, 8.84, 8.96, 0.19),
        ],
    )
    drift(
        8.4,
        [
            (-6.9, 10.87, 10.89, 0.12),
            (-5.1, 10.22, 11.58, 0.5),
            (-4.28, 10.54, 11.39, 0.35),
            (-3.28, 11.19, 11.25, 0.15),
        ],
    )
plants = [
    p.finish("drift_" + name, m["flat"]("drift " + name, cols[name]))
    for name, p in parts.items()
    if p.bm.faces
]
bpy.context.view_layer.update()
after = list(measure(old + plants))
fitted_hits = check_faces(old + plants)
print("SUPPORT", sum(checks), len(checks))
print("MARGIN", original_hits, fitted_hits)
with (out / "fit.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["planting", "roof", "vertices_inside_plan", "min_distance_m", "face_boxes_in_margin"])
    for option, rows in [("old", before), ("new", after)]:
        for row in rows:
            w.writerow([option, *row, (original_hits if option == "old" else fitted_hits)[row[0]]])
print("TRIS", sum(m["tris_of"](o) for o in plants))
if first_pass:
    from_above("islands")
else:
    assert checks and all(checks), "a gravel sample is off the ledge"
assert not any(fitted_hits.values()), "foliage inside the 10 cm margin"
if not first_pass and not geometry_only:
    from_above("joined")
# The proxy glass in the drawing is opaque. Hide only that temporary
# geometry when testing the ideal panes analytically.
reading = Path(__file__).resolve().parent.parent / "2026-12-29-evening-cedar" / "ledge.py"
if not first_pass and not geometry_only:
    for obj in lanterns:
        obj.hide_render = True
    runpy.run_path(str(reading), init_globals={"fitted_study": m, "output_folder": out})
