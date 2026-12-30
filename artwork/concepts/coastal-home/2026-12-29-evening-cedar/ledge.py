"""Trace an ideal mirrored shaft above the reading chair in the stratum study."""

import csv
import math
from pathlib import Path
import runpy
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

study = globals().get("fitted_study")
if study is not None:
    # The garden comparison supplies a fitted roof with the preview frames hidden.
    out = globals()["output_folder"]
else:
    out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    sys.argv = ["blender", "--", "--views=", "--out=" + str(out)]
    study = runpy.run_path("bin/render_sea_front_massings.py")
    study["show"]("stratum")
bpy.context.view_layer.update()
chair = runpy.run_path("bin/coastal_bedroom_fit.py")
to_world = Matrix.Translation(chair["CHAIR_AT"]) @ Matrix.Rotation(chair["CHAIR_YAW"], 4, "Z")
eye = to_world @ Vector((0, -0.091, 1.205))
ledge = to_world @ Vector((0.347, -0.037, 0.6905))
points = {"eye": eye, "ledge": ledge}
for name, i, j in [("left", -1, 0), ("right", 1, 0), ("back", 0, -1), ("front", 0, 1)]:
    points[name] = to_world @ Vector((0.347 + i * 0.055, -0.037 + j * 0.105, 0.6905))

# The ideal opening ends just below the lowest measured vault height.
X, Y, W, D = -7.2, -4.6, 0.72, 1.12
bottom, top = 5.0, 9.66


def model():
    vs, fs = [], []
    for obj in study["scene"].objects:
        if obj.type != "MESH" or obj.hide_render or not obj.visible_camera or obj.get("shadowOnly"):
            continue
        ext = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        if max(q.z for q in ext) < 2.18:
            continue
        base = len(vs)
        vs.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        obj.data.calc_loop_triangles()
        fs.extend(tuple(base + i for i in tri.vertices) for tri in obj.data.loop_triangles)
    return BVHTree.FromPolygons(vs, fs, all_triangles=True)


tree = model()


def blocked(origin, direction, distance=100):
    direction = direction.normalized()
    return tree.ray_cast(origin + direction * 0.001, direction, distance - 0.002)[0] is not None


def fold(x, slope, width):
    t = (x + slope * (top - bottom)) / width + 0.5
    cell = math.floor(t)
    sign = 1 if cell % 2 == 0 else -1
    return sign * (t - cell - 0.5) * width, sign, abs(cell)


# Use the ridge and bars of the desk study. The model is only intersected
# below the shaft and above its outlet. There is no physical hole in the file.
def through(x, y, u, v):
    a, sx, i = fold(x, u, W)
    b, sy, j = fold(y, v, D)
    dx, dy = sx * u, sy * v
    height = min((0.255 - s * 0.42 * a) / (1 + s * 0.42 * dx)
                 for s in (-1, 1) if 1 + s * 0.42 * dx > 0)
    px, py = abs(a + dx * height), abs(b + dy * height)
    if not (0.022 <= px < 0.4 and 0.0085 <= py < 0.5865):
        return None
    shade = blocked(Vector((X + a, Y + b, top)), Vector((dx, dy, 1)))
    return (sx, sy), i + j, shade


assert through(0, 0.1, 0, 0) is None and through(0.15, 0, 0, 0) is None
assert through(0.15, 0.1, 0, 0) == ((1, 1), 0, False)
for side in (-1, 1):
    for cells, pos, sign, hits in [(0.25, 0.25, 1, 0), (0.75, 0.25, -1, 1), (1.25, -0.25, -1, 1)]:
        value, s, h = fold(0, side * cells * W / (top - bottom), W)
        assert abs(value / W - pos * side) < 1e-10 and (s, h) == (sign, hits)


def sky(p, n):
    """Uniform-sky power on a horizontal surface, percent of open sky."""
    # Sample on a Fibonacci lattice. Regular columns repeatedly hit the same
    # vertical edge of the ridge and roof step, even on a fine rectangular grid.
    count, stride = n
    rise = bottom - p.z
    dark = lined = clear_sky = limit = 0
    for i in range(count):
        x = W * ((i + 0.5) / count - 0.5)
        y = D * (((i * stride) % count + 0.5) / count - 0.5)
        v = Vector((X + x, Y + y, bottom)) - p
        if blocked(p, v, v.length):
            continue
        weight = (rise / v.length_squared) ** 2
        limit += weight
        path = through(x, y, v.x / rise, v.y / rise)
        if path is None:
            continue
        _, hits, shade = path
        clear_sky += weight * 0.9 ** hits
        if not shade:
            lined += weight * 0.9 ** hits
            if not hits:
                dark += weight
    factor = 100 * 0.8 * W * D / (math.pi * count)
    assert 0 <= dark <= lined <= clear_sky <= limit
    return [value * factor for value in (dark, lined, clear_sky, limit)]


def reaches(p, sun):
    if sun.z <= 0:
        return False
    for sx in (-1, 1):
        for sy in (-1, 1):
            v = Vector((sun.x * sx, sun.y * sy, sun.z))
            t = (bottom - p.z) / v.z
            x, y = p.x + t * v.x - X, p.y + t * v.y - Y
            if abs(x) >= W / 2 or abs(y) >= D / 2 or blocked(p, v, t):
                continue
            path = through(x, y, v.x / v.z, v.y / v.z)
            if path and not path[2] and path[0] == (sx, sy):
                return True
    return False


with (out / "reading.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(["point", "samples", "dark_pct", "lined_pct", "no_external_shade_pct", "aperture_limit_pct"])
    for name, p in points.items():
        if name == "eye":
            continue
        coarse = sky(p, (75025, 46368))
        fine = sky(p, (196418, 121393))
        for grid, row in [(75025, coarse), (196418, fine)]:
            writer.writerow([name, grid, *(round(value, 5) for value in row)])
        assert max(abs(a - b) for a, b in zip(coarse, fine)) < 0.005

days = {}
with (out / "sun.csv").open() as f:
    for row in csv.DictReader(f):
        days.setdefault(row["date"], []).append((
            int(row["minute"]), float(row["altitude"]), Vector([float(row[c]) for c in "xyz"])
        ))

with (out / "beam.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(["point", "day", "min_altitude", "sun_at_9", "at_9", "minutes_before_12", "minutes_total", "first_minute", "last_minute"])
    for name, p in points.items():
        farthest = math.hypot(abs(X - p.x) + W / 2, abs(Y - p.y) + D / 2)
        required = math.degrees(math.atan2(bottom - p.z, farthest))
        for date, rows in days.items():
            assert len(rows) == 930
            hits = [t for t, h, v in rows if reaches(p, v)]
            at_nine = next(h for t, h, v in rows if t == 540)
            assert at_nine < required and 540 not in hits
            assert all(h + 0.001 >= required for t, h, _ in rows if t in hits)
            writer.writerow([name, date, round(required, 2), round(at_nine, 2), 540 in hits,
                             sum(t < 720 for t in hits), len(hits), *([min(hits), max(hits)] if hits else ["", ""])])
