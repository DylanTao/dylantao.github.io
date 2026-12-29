"""From repo root run Blender 4.5 -b --factory-startup --disable-autoexec
--python-exit-code 1 -P this_file -- output_directory. No save or export.
"""
import csv
import math
from pathlib import Path
import runpy
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
sys.argv = ["blender", "--", "--views=", "--samples=22", "--expday=1.5", "--scale=65", "--out=" + str(out)]
model = runpy.run_path("bin/render_sea_front_massings.py")
scene = model["scene"]
model["HOURS"].update(day=("21 Dec noon", 2026, 12, 21, 720, -8),
                      dusk=("21 Dec dusk", 2026, 12, 21, 1015, -8))
for obj in model["FIGURE"] + model["GYM_OPENING_NOW"]:
    obj.hide_render = True
# All openings compared clear. Retain the bronze frames and sea rail.
for mat in bpy.data.materials:
    if mat == model["MAT"]["glass"] or "low-iron" in mat.name:
        mat.use_nodes = True
        tree = mat.node_tree
        clear = tree.nodes.new("ShaderNodeBsdfTransparent")
        tree.links.new(clear.outputs[0], tree.nodes.get("Material Output").inputs[0])
views = {
    "seat": ([.1, -8.56, .84], [.1, -1, 1.24], 68),
    "terrace": ([2.6, 1.8, 1.56], [-.2, -4.4, 2.38], 69),
}
# Sample only the opening and the overhang. Discard everything in front
# of the eye inside the room and beyond the terrace. The separate rendered
# views keep the hearth, floor lantern and furniture in place.
def survey(state):
    vertices, faces = [], []
    for obj in scene.objects:
        if obj.hide_render or not obj.visible_camera or obj.type != "MESH":
            continue
        if obj.get("shadowOnly") or obj.get("massing") in ("glass", "edge"):
            continue
        box = [obj.matrix_world @ Vector(v) for v in obj.bound_box]
        if max(v.y for v in box) < -4.05 or min(v.y for v in box) > 3.1:
            continue
        mats = [m.name.lower() if m else "" for m in obj.data.materials]
        offset = len(vertices)
        vertices.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        for p in obj.data.polygons:
            if mats and ("glass" in mats[p.material_index] or "low-iron" in mats[p.material_index]):
                continue
            faces.append([v + offset for v in p.vertices])
    tree = BVHTree.FromPolygons(vertices, faces)
    def clear(x, dz, dx=0):
        ray = Vector((dx, 1, dz))
        eye = Vector((x, -8.56, .84))
        start = eye + 4.51 * ray
        return tree.ray_cast(start, ray.normalized(), 7.15 * ray.length)[0] is None
    for x in [-.64, .1275, .895, 1.6625, 2.43]:
        # Sweep the forward 60 degrees at the horizon, and from level
        # to the first obstruction straight above each seat, in .1 deg.
        tangent = lambda i: math.tan(math.radians(i / 10))
        span = sum(clear(x, 0, tangent(i)) for i in range(-300, 300)) / 10
        top = next((i/10 for i in range(700) if not clear(x, tangent(i))), 70)
        writer.writerow([state, x, span, top])

with (out / "angles.csv").open("w", newline="", encoding="utf-8") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(["study", "seat_x_m", "clear_in_60_deg", "first_obstruction_deg"])
    for state in model["STATES"]:
        model["show"](state)
        bpy.context.view_layer.update()
        survey(state)

for state in model["STATES"]:
    model["show"](state)
    for hour, view in [("day", "seat"), ("dusk", "seat"), ("day", "terrace")]:
        eye, target, fov = views[view]
        model["set_hour"](hour)
        model["aim"](dict(eye=eye, target=target, fov=fov))
        path = out / f"{state}-{hour}-{view}.png"
        model["render"](path)
