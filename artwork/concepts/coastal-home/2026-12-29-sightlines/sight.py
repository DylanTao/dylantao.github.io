"""Trace the garden from the public entry and the stairs on the proposed roof."""

import sys, runpy, csv, math, bpy
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1 :]
sys.argv.append("--geometry")
g = runpy.run_path("artwork/concepts/coastal-home/2026-12-29-roof-garden/garden.py")
m, plants, out, scene = (g[k] for k in ["m", "plants", "out", "scene"])


# Omit even the frames of any mesh carrying a transparent material in
# the second pass. This errs on the side of leaving the garden visible.
def possibly_clear(obj):
    materials = [mat for mat in obj.data.materials if mat]
    title = " ".join([obj.name, *(mat.name for mat in materials)]).lower()
    if any(
        k in title
        for k in ("glass", "glaz", "window", "pane", "canopy", "screen", "rail")
    ):
        return True
    for mat in materials:
        if mat.diffuse_color[3] < 1:
            return True
        if not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type in ("BSDF_TRANSPARENT", "BSDF_GLASS", "BSDF_REFRACTION"):
                return True
            if node.type == "BSDF_PRINCIPLED":
                alpha = node.inputs["Alpha"]
                transmission = node.inputs["Transmission Weight"]
                if (
                    alpha.is_linked
                    or transmission.is_linked
                    or alpha.default_value < 1
                    or transmission.default_value > 0
                ):
                    return True
    return False


all_objects = [
    o
    for o in scene.objects
    if o.type == "MESH"
    and not o.hide_render
    and o.visible_camera
    and o not in plants
    and ("--clear" not in args or not possibly_clear(o))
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
            max(p.z for p in corners) < (3.5 if "--passage" in args else 7.6)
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


def check(name, canopies, vertical=None):
    eye, rot, half = point(name)
    scale = 1 if "--quick" in args else 4
    w, h = 360 * scale, 250 * scale
    right = rot @ Vector((2 * half / h, 0, 0))
    down = rot @ Vector((0, -2 * half / h, 0))
    start = rot @ Vector((-(w - 1) * half / h, (h - 1) * half / h, -1))
    counts = [set() for _ in canopies]
    projected = 0
    for j in range(h) if vertical is None else vertical:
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


def flight(canopies):
    # From the approach into the upper and lower flights. The views after the
    # first two use bin/coastal_arrival_stair_hall.py in Blender coordinates.
    path = [views["gate"], views["stairs"]] + [
        ((0.2, -30.3, 9.9), (0.2, -22.0, 6.2), 75),
        ((0.2, -27.6, 8.25), (0.2, -21.0, 5.0), 75),
        ((0.2, -25.3, 6.96), (0.0, -19.0, 3.4), 75),
        ((0.2, -23.3, 6.25), (-0.6, -18.2, 2.9), 80),
        ((0.2, -21.8, 5.3), (-0.9, -17.4, 2.6), 80),
        ((0.9, -19.5, 4.2), (-3.2, -19.2, 3.9), 85),
    ]
    all_bounds = [
        o.matrix_world @ Vector(p)
        for o in set(plants + dart + blade)
        for p in o.bound_box
    ]
    with (out / "passage.csv").open("w", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(
            [
                "frame",
                "x",
                "y",
                "z",
                "fov",
                "width_bound_px",
                "visible",
                "blade",
                "blade_changed",
                "both_hidden",
                "half_pixel",
            ]
        )
        frames = range((len(path) - 1) * 5 + 1)
        for i in frames:
            segment = min(i // 5, len(path) - 2)
            t = i / 5 - segment
            a, b, f = path[segment]
            c, d, h = path[segment + 1]
            here = Vector(a).lerp(Vector(c), t)
            gaze = (
                (Vector(b) - Vector(a))
                .normalized()
                .lerp((Vector(d) - Vector(c)).normalized(), t)
            )
            lens = f + (h - f) * t
            views["moving"] = (here, here + gaze, lens)
            eye, rot, half = point("moving")
            corners = [rot.inverted() @ (pt - eye) for pt in all_bounds]
            nearest = min(-p.z for p in corners)
            if nearest <= 0:
                vertical = None
            else:
                ys = [500 * (1 + p.y / (p.z * half)) for p in corners]
                vertical = range(max(0, int(min(ys)) - 2), min(1000, int(max(ys)) + 3))
            size = 0.012 * 500 / (half * nearest) if nearest > 0 else None
            result = check("moving", canopies, vertical)
            # Baseline switches when a representative grass blade reaches half a
            # pixel. Delay until the change is fully occluded to avoid a visible step.
            threshold = int(size >= 0.50) if size is not None else ""
            full_hits, low_hits, changed = result[4:]
            writer.writerow(
                [
                    i,
                    *[round(v, 4) for v in here],
                    round(lens, 2),
                    round(size, 4) if size is not None else "",
                    full_hits,
                    low_hits,
                    changed,
                    int(full_hits == low_hits == 0),
                    threshold,
                ]
            )
            print("STEP", i, size, full_hits, low_hits, changed, flush=True)


def across(canopies):
    # Look directly at the beds on either side of the stair. Give the eye
    # an extra 20 cm to test whether the low parapet still hides the grass.
    with (out / "sides.csv").open("w", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(
            [
                "frame",
                "x",
                "y",
                "z",
                "fov",
                "unblocked_reference",
                "full",
                "blade",
                "changed",
            ]
        )
        for i in range(14, 22):
            a, b = (
                ((0.2, -30.3, 9.9), (0.2, -27.6, 8.25))
                if i < 15
                else ((0.2, -27.6, 8.25), (0.2, -25.3, 6.96))
                if i < 20
                else ((0.2, -25.3, 6.96), (0.2, -23.3, 6.25))
            )
            centre = Vector(a).lerp(Vector(b), (i % 5) / 5)
            for offset in (-0.4, 0.4):
                here = centre + Vector((offset, 0, 0.20))
                views["side"] = (here, (-0.3, -5.4, 9.75), 73)
                eye, rot, half = point("side")
                corners = [
                    rot.inverted() @ (o.matrix_world @ Vector(p) - eye)
                    for o in set(plants + blade)
                    for p in o.bound_box
                ]
                assert all(
                    p.z < 0 and abs(p.x / p.z) < 1.44 * half and abs(p.y / p.z) < half
                    for p in corners
                )
                ys = [500 * (1 + p.y / (p.z * half)) for p in corners]
                result = check(
                    "side", canopies, range(int(min(ys)) - 2, int(max(ys)) + 3)
                )
                assert result[3] > 0
                writer.writerow([i, *[round(v, 4) for v in here], 73, *result[3:]])
                print("SIDE", i, offset, result[3:], flush=True)


if "--passage" in args:
    assert "--quick" not in args
    canopies = [full, tree(blade)]
    flight(canopies)
    across(canopies)
else:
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
