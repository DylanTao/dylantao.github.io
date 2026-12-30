"""Does the bedroom roof light fit on a single ledge? No changes saved."""

import csv
from pathlib import Path
import runpy
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(exist_ok=True, parents=True)
sys.argv = [
    "blender", "--", "--views=", "--out=" + str(out),
    "--expday=1.1", "--scale=60", "--samples=24",
]
study = runpy.run_path("bin/render_sea_front_massings.py")
scene = study["scene"]
wells = [("study", -10.4, -5.5), ("bedroom", -7.2, -4.6), ("gym", 8.4, -6.3)]


def roofs():
    """Collect the solid roof and ceiling meshes, ignoring plants and shadow proxies."""
    bpy.context.view_layer.update()
    vs, fs = [], []
    for obj in scene.objects:
        if obj.type != "MESH" or obj.hide_render or not obj.visible_camera or obj.get("shadowOnly"):
            continue
        if obj.name.startswith("core_flora_"):
            continue
        ext = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        if max(q.z for q in ext) < 3 or min(q.y for q in ext) > -3:
            continue
        base = len(vs)
        vs.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        obj.data.calc_loop_triangles()
        fs.extend(tuple(base + i for i in tri.vertices) for tri in obj.data.loop_triangles)
    return BVHTree.FromPolygons(vs, fs, all_triangles=True)


def heights(tree, x, y):
    top = []
    for i in range(-4, 5):
        for j in range(-6, 7):
            origin = Vector((x + i * .1, y + j * .1, 15))
            hit = tree.ray_cast(origin, Vector((0, 0, -1)))[0]
            if hit is None or hit.z < 3:
                raise ValueError(("missing roof", x, y, i, j))
            top.append(round(hit.z, 4))
    return top


def draw(state):
    """Put a solid glass-colored gauge on the lower ledge. No opening is cut."""
    parts = [
        study["box"]("outer curb", "bronze", (-7.6, -5.2, 9.60), (-6.8, -4.0, 9.72)),
        study["box"]("frame inset", "glass", (-7.56, -5.16, 9.72), (-6.84, -4.04, 9.73)),
    ]
    for part in parts:
        scene.collection.objects.link(part)
    study["set_hour"]("day")
    study["aim"](dict(eye=(-3.6, -2.6, 13.5), target=(-7.17, -4.6, 9.92), fov=33))
    study["render"](out / (state + ".png"))
    for part in parts:
        scene.collection.objects.unlink(part)


parts = study["OPTION_PARTS"]["stratum"]
(bed,) = [o for o in parts if o.name == "south canopy top bed"]
edge = max(v.co.x for v in bed.data.vertices)
moving = [v.index for v in bed.data.vertices if abs(v.co.x - edge) < .0001]
assert len(moving) == 4 and abs(edge + 7.85) < .0001, (moving, edge)
assert study["LOG"]["addedTris"] == {"present": 0, "stratum": 1180, "lantern": 1320, "wing": 1032}

with (out / "fit.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["state", "room", "samples", "low_m", "high_m", "above_low"])
    for state in ("present", "crossing", "stratum"):
        study["show"]("present" if state == "present" else "stratum")
        for index in moving:
            bed.data.vertices[index].co.x = -7.3 if state == "crossing" else edge
        bed.data.update()
        tree = roofs()
        for room, x, y in wells:
            levels = heights(tree, x, y)
            lo, hi = min(levels), max(levels)
            above = sum(h > lo for h in levels)
            w.writerow([state, room, len(levels), lo, hi, above])
            if state == "crossing" and room == "bedroom":
                assert (lo, hi, above) == (9.6, 10.8, 39), (lo, hi, above)
            elif state != "present":
                assert lo == hi == {"study": 10.8, "bedroom": 9.6, "gym": 8.4}[room], (room, lo, hi)
        if state != "present":
            draw(state)
