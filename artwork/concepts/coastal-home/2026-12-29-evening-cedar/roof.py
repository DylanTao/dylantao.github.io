"""Render the proposed high opening with matched lights. No source edits."""

import json
import math
from pathlib import Path
import runpy
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
out = Path(args[0]).resolve()
out.mkdir(exist_ok=True, parents=True)
sys.argv = [
    "blender",
    "--",
    "--views=",
    "--scale=100",
    "--samples=30",
    "--expdusk=1.2",
    "--out=" + str(out),
]
m = runpy.run_path("bin/render_sea_front_massings.py")
scene = m["scene"]
link = scene.collection.objects.link
m["show"]("stratum")
m["HOURS"]["dusk"] = ("Dec 7, 4:52 pm", 2026, 12, 7, 1012, -8)
for obj in m["FIGURE"] + m["GYM_OPENING_NOW"]:
    obj.hide_render = True
for mat in bpy.data.materials:
    if mat == m["MAT"]["glass"] or "low-iron" in mat.name:
        mat.use_nodes = True
        nt = mat.node_tree
        clear = nt.nodes.new("ShaderNodeBsdfTransparent")
        nt.links.new(clear.outputs[0], nt.nodes.get("Material Output").inputs[0])

# Keep the lower terrace tracks and the five upper panes of the sofa study.
for obj in m["OPTION_PARTS"]["stratum"]:
    if obj.name.startswith("living glass"):
        obj.hide_render = True
for name, vs, fs in json.loads((out.parent / "tracks.json").read_bytes()):
    link(m["make"](name, "bronze", vs, fs))
posts = [-5.1, -3.4, -0.85, 2.0, 4.0, 5.1]
for i, x in enumerate(posts):
    link(
        m["box"](f"upper {i}", "bronze", (x - 0.03, -3.5, 3.29), (x + 0.03, -3.4, 5.69))
    )
link(m["box"]("head", "bronze", (-5.1, -3.50, 5.69), (5.1, -3.40, 5.75)))
# The old arch leaves a pointed sliver of rock at the north end. Bring
# the pier through, stopping above the doors without touching the tracks.
link(m["box"]("pier return", "rock", (4.80, -3.58, 3.29), (5.12, -3.19, 5.75)))
# A shield above the door heads blocks the direct view of the light.
link(m["box"]("shelf", "bronze", (-5.10, -3.41, 3.265), (4.81, -3.23, 3.305)))
link(m["box"]("lip", "bronze", (-5.10, -3.25, 3.30), (4.81, -3.23, 3.36)))


def light(name, mode, point, power):
    data = bpy.data.lights.new(name, mode)
    data.energy = power
    data.color = (1.0, 0.635, 0.36)
    obj = bpy.data.objects.new(name, data)
    obj.location = point
    link(obj)
    return obj


# Room lights use the site's positions. Model watts are common to all variants.
home = json.loads(Path("assets/models/home/manifest.json").read_bytes())
fixtures = home["interiorLights"]
for kind, strength in [
    ("pendant", 11),
    ("vault", 12),
    ("shelf", 3),
    ("downlights", 5),
    ("dining", 4),
]:
    entries = fixtures[kind]
    for x, z, neg_y in [entries] if kind == "pendant" else entries:
        light(kind, "POINT", (x, -neg_y, z), strength).data.shadow_soft_size = 0.11


def strip(x0, x1, power):
    obj = light("recess", "AREA", ((x0 + x1) / 2, -3.33, 3.32), power)
    # Local X runs parallel to the head of the opening. Aim the strip
    # upward and out rather than back towards the seated viewer.
    obj.rotation_euler.x = math.radians(151)
    obj.data.shape = "RECTANGLE"
    obj.data.size = x1 - x0
    obj.data.size_y = 0.042
    obj.data.spread = math.radians(96)
    return obj


def rig(spans, total):
    length = sum(b - a for a, b in spans)
    return [strip(a, b, total * (b - a) / length) for a, b in spans]


power = 10
rigs = {
    "off": [],
    "bright": rig([(-4.85, 4.55)], 80),
    "line": rig([(-4.85, 4.55)], power),
    "bays": rig([(-4.8, -3.6), (-0.48, 1.64), (2.42, 3.58)], power),
}
assert all(
    abs(sum(o.data.energy for o in rigs[k]) - power) < 1e-4 for k in ("line", "bays")
)
bpy.context.view_layer.update()
# Confirm the centre line and both ends of every section actually illuminate the roof.
dg = bpy.context.evaluated_depsgraph_get()
for strip_group in ["line", "bays"]:
    for light_obj in rigs[strip_group]:
        mat = light_obj.matrix_world
        for f in (-0.49, 0.0, 0.49):
            p = mat @ Vector((light_obj.data.size * f, 0, 0))
            d = mat.to_3x3() @ Vector((0, 0, -1))
            hit, pt, normal, idx, mesh, transform = scene.ray_cast(dg, p, d, distance=5)
            if not hit or mesh.name != "brow cedar soffit":
                raise ValueError((light_obj.name, p, pt, mesh and mesh.name))
views = {
    "sea": m["VIEWS"]["sea"],
    "pool": dict(eye=[0.12, 4.6, 1.54], target=[0.12, -3.5, 2.51], fov=52),
    "sofa": dict(eye=[0.1, -8.56, 0.84], target=[0.1, -1, 1.24], fov=68),
}
points = {}
for view, spec in views.items():
    m["aim"](spec)
    bpy.context.view_layer.update()

    # Sample horizontal positions on the cedar itself, well clear of its edges.
    def uv(x, y, z):
        u, v, d = world_to_camera_view(scene, m["camera"], Vector((x, y, z)))
        return [u, 1 - v, d]

    points[view] = {}
    for label, z, ys in [
        ("cedar", 5.75, [-1.2, -1.75, -2.30, -2.85]),
        ("pool", 0, [1.0, 1.5, 2, 2.5]),
    ]:
        points[view][label] = [
            [x, uv(x, y, z)] for y in ys for x in [k / 10 for k in range(-48, 49)]
        ]
    for hour in ["dusk", "night"]:
        m["set_hour"](hour)
        for name, active in rigs.items():
            if name == "bright" and hour == "night":
                continue
            for lamps in rigs.values():
                for lamp in lamps:
                    lamp.hide_render = lamp not in active
            path = out / f"{view}-{hour}-{name}.png"
            print("DRAW", path.name, flush=True)
            m["render"](path)
(out / "samples.json").write_text(json.dumps(points))
