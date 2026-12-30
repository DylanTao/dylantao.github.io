"""Blender 4.5 from repository root. See README.md for the command.
All changes are in memory. Use the same equipment and open doorway in each view.
"""

import csv
import json
import math
import runpy
import sys
from pathlib import Path
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(exist_ok=True, parents=True)
measure_only = "--measure" in sys.argv
sys.argv = [
    "blender",
    "--",
    "--views=",
    "--scale=70",
    "--samples=22",
    "--expday=1.15",
    "--out=" + str(out),
]
m = runpy.run_path("bin/render_sea_front_massings.py")
scene = m["scene"]


def greenhouse():
    for o in m["FIGURE"] + m["GYM_OPENING_NOW"]:
        o.hide_render = True
    # Study the geometry at unit glass transmission, retaining the frames.
    for mat in bpy.data.materials:
        if mat == m["MAT"]["glass"] or "low-iron" in mat.name:
            mat.use_nodes = True
            tree = mat.node_tree
            clear = tree.nodes.new("ShaderNodeBsdfTransparent")
            tree.links.new(
                clear.outputs[0], tree.nodes.get("Material Output").inputs[0]
            )


def shade_mesh():
    verts, faces = [], []
    for o in scene.objects:
        if (
            o.type != "MESH"
            or o.hide_render
            or not o.visible_camera
            or o.get("shadowOnly")
        ):
            continue
        if (
            o.get("massing") in ("glass", "edge", "figure")
            or o == m["sea"]
            or o.get("window")
        ):
            continue
        if any(mat and "low-iron" in mat.name for mat in o.data.materials):
            continue
        # Omit the contents of the gym. Measure the opportunity for light to
        # enter through the architecture independently of the chosen workout.
        if not o.get("massing") and o.name.startswith(("gym_", "gym ", "gym.")):
            continue
        if max((o.matrix_world @ Vector(c)).z for c in o.bound_box) < 1.10:
            continue
        start = len(verts)
        verts.extend(o.matrix_world @ v.co for v in o.data.vertices)
        o.data.calc_loop_triangles()
        faces.extend(
            tuple(i + start for i in f.vertices) for f in o.data.loop_triangles
        )
    return BVHTree.FromPolygons(verts, faces, all_triangles=True)


def hemisphere(n):
    # Equal weights under Lambert's cosine law on the upward hemisphere.
    for i in range(n):
        a = math.pi * (3 - math.sqrt(5)) * i
        r = math.sqrt((i + 0.5) / n)
        yield Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))


def afternoon(month, offset):
    for minute in range(12 * 60 + 5, 20 * 60, 10):
        north, up, east = m["sun_vector"](2026, month, 21, minute, offset)
        if up > 0:
            yield Vector((north, -east, up)).normalized()


def pool_path():
    # Sample by distance along the authored entrance rather than giving
    # each turn equal weight. Convert from Three's Y-up to Blender Z-up.
    home = json.loads(Path("assets/models/home/manifest.json").read_bytes())
    path = [
        Vector((x, -z, y + 1.45))
        for x, y, z in home["infinityPool"]["activity"]["entranceRoute"]
    ]
    segments = list(zip(path, path[1:]))
    length = sum((b - a).length for a, b in segments)
    count = math.ceil(length / 0.20)
    for i in range(count):
        distance = (i + 0.5) * length / count
        for a, b in segments:
            run = (b - a).length
            if distance < run:
                yield a.lerp(b, distance / run)
                break
            distance -= run


courses = [
    o
    for o in m["OPTION_PARTS"]["stratum"]
    if o.name in {"brow cedar soffit", "brow bed", "bed 2"}
]
assert len(courses) == 3
corners = [
    (o, v.index, v.co.y)
    for o in courses
    for v in o.data.vertices
    if any(abs(v.co.x - x) < 0.001 for x in (6.2, 11.2))
]
assert len(corners) == 12


def survey(state, extra):
    m["show"]("present" if state == "present" else "stratum")
    # Reset the three roof courses before each alternative.
    # Rendering can rebuild Blender's vertex buffers. Resolve each index
    # again rather than retaining a vertex reference across renders.
    for o, index, y in corners:
        o.data.vertices[index].co.y = y + extra
    for o in courses:
        o.data.update()
    assert all(
        abs(o.data.vertices[index].co.y - y - extra) < 0.0001 for o, index, y in corners
    )
    if state == "shade":
        # Keep the glass clear. The last 20 mm sit in the north return.
        box = m["box"]
        shade = [box("garden shade", "cedar", (8.40, -1.32, 3.48), (11.21, 1.38, 3.56))]
        for y in (-1.18, 1.24):
            shade.append(
                box(
                    "garden bracket",
                    "bronze",
                    (8.46, y - 0.03, 3.35),
                    (11.21, y + 0.03, 3.48),
                )
            )
            shade.append(
                box(
                    "garden shoe",
                    "bronze",
                    (11.14, y - 0.09, 3.11),
                    (11.21, y + 0.09, 3.57),
                )
            )
        m["OPTION_PARTS"]["stratum"].extend(shade)
        for obj in shade:
            scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    tree = shade_mesh()
    rows = []

    def sample(name, origins, x="", y=""):
        def lit(directions):
            return sum(
                tree.ray_cast(p, d)[0] is None for p in origins for d in directions
            ) / len(origins)

        sky = 100 * lit(list(hemisphere(4096))) / 4096
        minutes = [
            10 * lit(list(afternoon(month, zone)))
            for month, zone in [(12, -8), (3, -7), (6, -7)]
        ]
        rows.append([state, name, x, y, round(sky, 2), *(round(t, 1) for t in minutes)])

    for name, x, y in [
        ("bike", 8.57, -4.18),
        ("bench", 10.20, -5.7),
        ("lifting bay", 8.70, -7.10),
        ("lawn", 9, 2.42),
    ]:
        origins = [
            Vector((x + i * 0.12, y + j * 0.12, 1.45))
            for i in range(-1, 2)
            for j in range(-1, 2)
        ]

        sample(name, origins, x, y)
    # Also sample the usable middle of the lawn, excluding the rounded
    # perimeter. Use a seated height and a separate afternoon per day.
    origins = [
        Vector((x, y, 1.1))
        for x in (4.5, 5.6, 6.7, 7.8, 8.9)
        for y in (-0.4, 0.8, 2.0, 3.2)
    ]
    sample("lawn grid", origins)
    # The cork mat footprint from coastal_workout_garden.py, away from the rolled edge.
    sample(
        "mat",
        [
            Vector((5.15 + 0.67 * (i + 0.5) / 3, 1.55 + 1.82 * (j + 0.5) / 9, 1.10))
            for i in range(3)
            for j in range(9)
        ],
    )
    sample("pool approach", list(pool_path()))
    return rows


greenhouse()
with (out / "survey.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(
        [
            "option",
            "area",
            "x",
            "y",
            "visible_cosine_percent",
            "dec_minutes",
            "mar_minutes",
            "jun_minutes",
        ]
    )
    for state, extra in (
        ("present", 0),
        ("stratum", 0),
        ("plus1.5", 1.5),
        ("plus3", 3),
        ("shade", 0),
    ):
        w.writerows(survey(state, extra))
        f.flush()
        if measure_only:
            continue
        for hour, month, minute, zone in [
            ("winter", 12, 885, -8),
            ("summer", 6, 960, -7),
        ]:
            if extra and month == 12:
                continue
            m["HOURS"]["day"] = (hour, 2026, month, 21, minute, zone)
            m["set_hour"]("day")
            for view, eye, at in [
                ("bench", [10.30, -6.93, 1.50], [8.50, -3.35, 1.60]),
                ("garden", [6.34, 0.06, 1.50], [8.5, -3.35, 2.15]),
            ]:
                m["aim"](dict(eye=eye, target=at, fov=62))
                m["render"](out / f"{state}-{hour}-{view}.png")
