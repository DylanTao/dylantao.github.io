"""Trace the garden from the public entry and the stairs on the proposed roof."""

import sys, runpy, csv, math, bpy
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1 :]
sys.argv.append("--geometry")
g = runpy.run_path("artwork/concepts/coastal-home/2026-12-29-roof-garden/garden.py")
m, plants, out, scene = (g[k] for k in ["m", "plants", "out", "scene"])
all_objects = [
    o
    for o in scene.objects
    if o.type == "MESH" and not o.hide_render and o.visible_camera and o not in plants
]
for o in plants:
    print(
        "MESH",
        o.name,
        m["tris_of"](o),
        len(o.data.vertices),
        len(o.data.polygons),
        o.hide_render,
        flush=True,
    )


def tree(objects):
    vertices, faces = [], []
    for obj in objects:
        mat = obj.matrix_world
        corners = [mat @ Vector(p) for p in obj.bound_box]
        if (
            max(p.z for p in corners) < 7.6
            or max(p.y for p in corners) < -36
            or min(p.y for p in corners) > 1
        ):
            continue
        offset = len(vertices)
        vertices.extend(mat @ v.co for v in obj.data.vertices)
        faces.extend(tuple(i + offset for i in f.vertices) for f in obj.data.polygons)
    print("FACES", len(faces), flush=True)
    return BVHTree.FromPolygons(vertices, faces)


def pose(eye, yaw, pitch, fov):
    d = Vector(
        (
            math.sin(yaw) * math.cos(pitch),
            -math.cos(yaw) * math.cos(pitch),
            math.sin(pitch),
        )
    )
    return eye, Vector(eye) + d, fov


views = {
    "gate": pose((1.06, -34.30, 9.77489362), -2.83059437, -0.073496, 70),
    "stairs": pose(
        (0.87198531, -31.86984279, 9.90008984), -3.10900017, -0.39688026, 62
    ),
    "toward-study": ((0.87198531, -31.86984279, 9.90008984), (-10.4, -5.5, 10.8), 45),
    "toward-gym": ((0.87198531, -31.86984279, 9.90008984), (8.4, -6.3, 8.4), 45),
    "south": ((-3.9, -9.6, 15.2), (-9, -5.1, 10.3), 36),
    "north": ((11.1, -9.8, 11.5), (8.3, -6.1, 8.4), 38),
}


def point(name):
    eye, target, fov = views[name]
    m["aim"](dict(eye=eye, target=target, fov=fov))
    bpy.context.view_layer.update()
    return (
        Vector(eye),
        m["camera"].matrix_world.to_quaternion(),
        math.tan(math.radians(fov) * 0.5),
    )


opaque = tree(all_objects)
full = tree(plants)


def check(name, canopies):
    eye, rot, half = point(name)
    scale = 1 if "--quick" in args else 4
    w, h = 360 * scale, 250 * scale
    right = rot @ Vector((2 * half / h, 0, 0))
    down = rot @ Vector((0, -2 * half / h, 0))
    start = rot @ Vector((-(w - 1) * half / h, (h - 1) * half / h, -1))
    counts = [set() for _ in canopies]
    projected = 0
    for j in range(h):
        d = start + down * j
        for i in range(w):
            direction = d + right * i
            distances = [canopy.ray_cast(eye, direction)[3] for canopy in canopies]
            if distances[0] is not None:
                projected += 1
            if all(z is None for z in distances):
                continue
            nearer = opaque.ray_cast(eye, direction)[3]
            for mask, z in zip(counts, distances):
                if z is not None and (nearer is None or z < nearer):
                    mask.add(j * w + i)
    return [
        name,
        w,
        h,
        projected,
        len(counts[0]),
        *[len(s) for s in counts[1:]],
        *[len(s ^ counts[0]) for s in counts[1:]],
    ]


def proxy(kind):
    # Preserve the tip, sway and centre of every grass blade. Compare one and two faces.
    result = []
    for obj in plants:
        if obj.name == "drift_wood":
            result.append(obj)
            continue
        mesh = obj.data
        verts = []
        faces = []
        weights = []
        for i in range(0, len(mesh.polygons), 2):
            quad, tip = mesh.polygons[i], mesh.polygons[i + 1]
            ia, ib, ic, ie = quad.vertices
            assert tuple(tip.vertices[:2]) == (ie, ic)
            a, b, c, e, t = (
                mesh.vertices[j].co for j in (ia, ib, ic, ie, tip.vertices[2])
            )
            root = (a + b) * 0.5
            side = (c - e) * 0.5
            uv = mesh.uv_layers.active.data
            base = uv[quad.loop_start].uv.x
            end = uv[tip.loop_start + 2].uv.x
            j = len(verts)
            if kind == "dart":
                mid = uv[quad.loop_start + 2].uv.x
                verts.extend([root, c + side * 0.3, t, e - side * 0.3])
                weights.extend([base, mid, end, mid])
                faces.extend([(j, j + 1, j + 3), (j + 3, j + 1, j + 2)])
            else:
                verts.extend([root - side * 1.3, root + side * 1.3, t])
                weights.extend([base, base, end])
                faces.append((j, j + 1, j + 2))
        proxy = bpy.data.meshes.new(kind)
        proxy.from_pydata(verts, [], faces)
        proxy.update()
        layer = proxy.uv_layers.new(name="UVMap")
        for loop in proxy.loops:
            layer.data[loop.index].uv = (weights[loop.vertex_index], 0.5)
        new = bpy.data.objects.new(kind + "_" + obj.name, proxy)
        new.matrix_world = obj.matrix_world.copy()
        proxy.materials.append(mesh.materials[0])
        scene.collection.objects.link(new)
        result.append(new)
    print("PROXY", kind, sum(m["tris_of"](o) for o in result), flush=True)
    assert not any(g["check_faces"](result).values())
    return result


dart = proxy("dart")
blade = proxy("blade")


def report(canopies):
    with (out / "visibility.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            [
                "view",
                "width",
                "height",
                "projected",
                "visible",
                "dart",
                "blade",
                "dart_changed",
                "blade_changed",
            ]
        )
        for name in views:
            result = check(name, canopies)
            print("RESULT", result, flush=True)
            writer.writerow(result)


report([full, tree(dart), tree(blade)])
if "--render" in args:
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.cycles.samples = 16
    for name in ("gate", "stairs", "south", "north"):
        point(name)
        for label, group in (("full", plants), ("blade", blade)):
            for o in set(plants + dart + blade):
                o.hide_render = o not in group
            m["render"](out / f"{name}-{label}.png")
