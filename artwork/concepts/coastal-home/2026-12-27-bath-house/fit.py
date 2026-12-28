"""Fit the bath enclosure in final web coordinates. Never move the original shell.

Run with Blender 4.5.9 on coastal-home.blend and supply a fresh output
directory after --. Bake only core_ofuro_ before the final shell export.
"""

import json
import sys
from pathlib import Path

import bmesh
import bpy

OUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
PREFIX = "core_ofuro_"
CEDAR, OAK, BRONZE = "cedar wood", "pale oak", "dark bronze"
GLASS = "facade low-iron glass"
parts = {}
doors = []
assert not any(obj.name.startswith(PREFIX) for obj in bpy.context.scene.objects)


def panel(group, material, points, front, back):
    """An extruded section. Coordinates in metres with Y up and +Z inland."""
    vertices, faces = parts.setdefault((group, material), ([], []))
    n, i = len(points), len(vertices)
    vertices.extend((x, -z, y) for z in (front, back) for x, y in points)
    faces.extend([tuple(i + j for j in reversed(range(n))), tuple(i + n + j for j in range(n))])
    for j in range(n):
        a, b = i + j, i + (j + 1) % n
        faces.append((a, b, b + n, a + n))


def box(group, material, x0, x1, y0, y1, z0, z1):
    assert x1 > x0 and y1 > y0 and z1 > z0
    panel(group, material, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1)


# Measured spring of the sandstone reveal. Give both end faces a small
# rebate into the rock. The cave itself is the room's fourth wall.
edge = [
    (5.144, 2.601),
    (5.109, 2.91),
    (5.056, 3.21),
    (4.978, 3.51),
    (4.865, 3.81),
    (4.722, 4.11),
    (4.522, 4.41),
    (4.32, 4.64),
    (4.282, 4.677),
]
panel(
    "horizon",
    GLASS,
    [(1.948, 2.898), (5.111, 2.898)] + edge[2:] + [(4.282, 4.768), (1.948, 4.768)],
    9.28,
    9.292,
)
box("return", GLASS, 1.905, 1.917, 2.898, 4.789, 9.294, 13.49)
box("joinery", CEDAR, 1.902, 1.944, 2.6, 2.9, 9.49, 13.49)
# The seaward pane is just outside the existing cedar guard. Keep the
# space between those louvers and the head of the pane clear.
box("joinery", CEDAR, 1.874, 1.95, 2.898, 4.766, 9.237, 9.296)
box("joinery", CEDAR, 1.916, 1.958, 2.9, 4.797, 10.379, 10.441)
box("joinery", CEDAR, 1.895, 1.947, 4.787, 4.865, 9.33, 13.49)
box("joinery", CEDAR, 1.869, 4.282, 4.787, 4.865, 9.216, 9.33)
box("gasket", BRONZE, 1.873, 4.2795, 4.766, 4.787, 9.238, 9.31)
# Reverse face of the room. A pair of leaves slides outside the clear
# opening. Their pockets sit in front of two fixed cheeks.
box("cheek", CEDAR, 1.898, 2.634, 2.601, 4.865, 13.489, 13.54)
panel(
    "cheek",
    CEDAR,
    [(3.706, 2.601)]
    + edge
    + [(4.2, 4.76), (4.097, 4.85), (4.282, 4.85), (4.282, 4.865), (3.706, 4.865)],
    13.49,
    13.541,
)
box("cheek", CEDAR, 2.634, 3.706, 4.681, 4.865, 13.493, 13.538)
box("rail", BRONZE, 1.936, 4.214, 4.67, 4.726, 13.381, 13.493)
# Reeds on the fixed cheeks catch a sliver of the shaft at midday.
for start, count in ((1.947, 13), (3.75, 10)):
    for i in range(count):
        x = start + 0.052 * i
        box("reeds", OAK, x, x + 0.019, 2.619, 4.655, 13.471, 13.492)

for name, sign in (("west", -1), ("east", 1)):
    group = "leaf_" + name
    pivot = 3.17
    a, b = sorted((pivot + sign * 0.002, pivot + sign * 0.548))
    box(group, OAK, a, b, 2.61, 4.672, 13.404, 13.457)
    # Recessed vertical pulls on each face and a slim meeting stile.
    x = pivot + sign * 0.061
    for z in (13.393, 13.453):
        box(group, BRONZE, x - 0.013, x + 0.013, 3.36, 3.809, z, z + 0.015)
    x = pivot + sign * 0.009
    box(group, BRONZE, x - 0.009, x + 0.009, 2.615, 4.666, 13.401, 13.46)
    doors.append(
        {
            "id": "onsen-" + name,
            "nodes": [PREFIX + group + "__" + m for m in (OAK, BRONZE)],
            "slideX": 0.55 * sign,
            "center": [3.17, 3.64, 13.43],
            "opening": {"min": [2.634, 2.6, 13.383], "max": [3.706, 4.67, 13.48]},
            "activationDistance": 1.18,
            "sensorGroup": "onsen",
            "floor": 2.6,
            "material": "pale oak with bronze pulls",
        }
    )

# A broad glazed light above the bath takes in the whole projection
# of the sloping light well at this height. The camera lifts the lid
# with the other cutaway ceilings. In Walk it stays on.
box("lid", CEDAR, 1.863, 4.282, 4.865, 4.943, 9.225, 10.293)
box("lid", CEDAR, 1.863, 4.282, 4.865, 4.943, 12.076, 13.495)
box("lid", CEDAR, 1.863, 1.993, 4.865, 4.943, 10.293, 12.076)
box("lid", CEDAR, 3.655, 4.282, 4.865, 4.943, 10.293, 12.076)
box("lid", GLASS, 2.02, 3.628, 4.898, 4.919, 10.32, 12.049)
for x in (2.006, 3.642):
    box("lid", BRONZE, x - 0.016, x + 0.016, 4.832, 4.922, 10.322, 12.048)
for z in (10.306, 12.063):
    box("lid", BRONZE, 1.991, 3.657, 4.832, 4.922, z - 0.016, z + 0.016)

for (group, material), (vertices, faces) in parts.items():
    name = PREFIX + group + "__" + material
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    assert all(edge.is_manifold for edge in bm.edges)
    assert bm.calc_volume(signed=True) > 0, name
    bm.free()
    mesh.materials.append(bpy.data.materials[material])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj["installationGroup"] = "upper"
    if group == "lid":
        obj["roomCeilingFor"] = "onsen"
    if material == GLASS:
        obj["glazing"] = True
    for door in doors:
        if name in door["nodes"]:
            obj["estateDoor"] = door["id"]
            obj["estateSlideX"] = door["slideX"]

(OUT / "doors.json").write_text(json.dumps(doors, indent=2))
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "fit.blend"), compress=True)
