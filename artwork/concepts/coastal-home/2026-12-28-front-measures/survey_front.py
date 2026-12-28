"""Measure the current cliff house without saving it. Blender 4.5 background mode.

From the repository root use blender -b artwork/coastal-home/coastal-home.blend
--python-exit-code 1 -P <this file> -- <output directory>. Coordinates are
Blender's, in metres. The old sampling lattice is the December 7 study's.
"""

import csv
import json
import runpy
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
mesh = {}
visibility = {}
for ob in scene.objects:
    visibility[ob.name] = (ob.hide_viewport, ob.hide_get())
    if ob.type != "MESH":
        continue
    points = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    mesh[ob.name] = {
        "box": [
            round(f(p[i] for p in points), 4) for f in (min, max) for i in range(3)
        ],
        "materials": [m.name for m in ob.data.materials if m],
        "hidden": bool(ob.hide_render),
    }


def save(name, data):
    (out / name).write_text(json.dumps(data, indent=1), encoding="utf-8")


save("bounds.json", mesh)


def vegetation(ob):
    return "flora" in ob.name or "planting" in ob.name


def visibility_for(up):
    for ob in scene.objects:
        old_view, old_hidden = visibility[ob.name]
        mask = vegetation(ob) or (ob.get("shadowOnly") if up else ob.get("flora"))
        ob.hide_viewport = old_view or (bool(mask) and not up)
        ob.hide_set(old_hidden or bool(mask))
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    return dg


def hit(origin, vector):
    yes, loc, _, _, obj, _ = scene.ray_cast(dg, Vector(origin), Vector(vector))
    if not yes:
        return None, None
    if vector[2] > 0:
        return round(loc.z, 1), obj.name
    return round(loc.z if vector[2] else loc.y, 2), obj.name


dg = visibility_for(False)
grid = {}
for x in (14, 11, 8, 5, 2, 0, -3, -6, -9, -10.5, -12, -14, -17, -20):
    grid[f"top x={x}"] = [
        (i / 2, *hit((x, i / 2, 40), (0, 0, -1))) for i in range(-40, 61)
    ]
for z in (-6, -4, -2, -0.5, 1, 3, 5, 7, 9, 11, 13):
    grid[f"face z={z}"] = [
        (i / 2, *hit((i / 2, 60, z), (0, -1, 0))) for i in range(-50, 51)
    ]
save("profile.json", grid)

dg = visibility_for(True)
save(
    "cover.json",
    [
        (x, y, *hit((x, y, 0.3), (0, 0, 1)))
        for x in range(16, -16, -1)
        for y in range(14, -8, -1)
    ],
)
print("Profiles measured", len(mesh), len(grid))

# Read just the overhanging sandstone. The first hit in the general grid
# can be a rail, a treadmill or the header of the garden door.

names = ["core__golden coastal sandstone", "core_section_gym__golden coastal sandstone"]
trees = []
for name in names:
    obj = scene.objects[name].evaluated_get(dg)
    assert not obj.hide_render
    trees.append(
        BVHTree.FromPolygons(
            [obj.matrix_world @ v.co for v in obj.data.vertices],
            [p.vertices[:] for p in obj.data.polygons],
        )
    )

with (out / "shelf.csv").open("w", encoding="utf8", newline="") as f:
    write = csv.writer(f, lineterminator="\n").writerow
    write(["x", "y", "underside_m", "object"])
    for ix in range(32, 45):
        for iy in range(-12, 37):
            x, y = ix / 4, iy / 4
            hits = []
            for name, tree in zip(names, trees):
                point, *_ = tree.ray_cast(Vector((x, y, 0.3)), Vector((0, 0, 1)))
                if point is not None:
                    hits.append((point.z, name))
            value, name = min(hits) if hits else (None, "")
            write([x, y, round(value, 3) if value is not None else "", name])

# Repeat the massing study in memory on this same house. The original script
# opens the file again. All measurements of the furnished house are saved.
root = Path.cwd()
before = Path(bpy.data.filepath).resolve()
assert before == (root / "artwork/coastal-home/coastal-home.blend").resolve()
sys.argv = [
    "blender",
    "--",
    "--states=present,stratum",
    "--views=",
    "--out=" + str(out.resolve()),
]
model = runpy.run_path(str(root / "bin/render_sea_front_massings.py"))
assert Path(bpy.data.filepath).resolve() == before


def at(x, y):
    origin = Vector((x, y, 0.3))
    for _ in range(64):
        ok, pos, _normal, _, obj, _ = scene.ray_cast(dg, origin, Vector((0, 0, 1)))
        if not ok:
            return "", ""
        if not obj.hide_render and pos.z > 2.5 and obj != model["sea"]:
            return (round(pos.z, 3), obj.name) if pos.z < 12 else ("", "")
        origin = pos + Vector((0, 0, 0.002))
    raise ValueError((x, y))


scene = model["scene"]
with (out / "shelf.csv").open(newline="") as f:
    rows = list(csv.reader(f))
rows[0].extend(["now_cover_m", "now_object", "study_cover_m", "study_object"])
for option in ["present", "stratum"]:
    model["show"](option)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    for row in rows[1:]:
        row.extend(at(float(row[0]), float(row[1])))
with (out / "shelf.csv").open("w", newline="") as f:
    csv.writer(f, lineterminator="\n").writerows(rows)

# Five samples of the earlier proposal intersected the infill of the old
# opening. A new head and full-height glazing replace it in the study.
assert not any(row[-1] == "core_gym_front_header" for row in rows[1:])
assert "core_gym_front_header" in model["LOG"]["hidden"]["stratum"]
assert "core_gym_front_header" not in model["LOG"]["hidden"]["present"]
