"""Tea garden and entrance study for d5160311f. Run on a copy, never save the scene."""

import base64, bpy, hashlib, importlib.util, json, math, os, sys
from pathlib import Path
from mathutils import Vector
import numpy as np

out = Path(os.environ["OUT"]).resolve()
root = Path(os.environ.get("REVIEW", ".")).resolve()
src = root / "artwork/coastal-home/coastal-home.blend"
assert bpy.app.version[:2] == (4, 5)
assert (
    hashlib.sha256(src.read_bytes()).hexdigest()
    == "fbf4c1d1ec44708d97a01c4419a07e1cda0325e1c38a09efcaa727eb9d68555b"
)
spec = importlib.util.spec_from_file_location("shore", root / "bin/render_coastal_shore_study.py")
shore = importlib.util.module_from_spec(spec)
spec.loader.exec_module(shore)
bpy.ops.wm.open_mainfile(filepath=str(src))
scene = bpy.context.scene


def node(tree, label):
    return tree.nodes.new("ShaderNode" + label)


def material(name, rgb, roughness=0.77):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = roughness
    return mat


def map_pixels(name, tree, tex, srgb=False):
    w, h = tex["width"], tex["height"]
    image = bpy.data.images.new(name, width=w, height=h, float_buffer=True)
    pixels = (
        np.frombuffer(base64.b64decode(tex["bytes"]), dtype=np.uint8).astype(np.float32).reshape((-1, 4))
        / 255
    )
    if srgb:
        val = pixels[:, :3]
        pixels[:, :3] = np.where(val <= 0.04045, val / 12.92, ((val + 0.055) / 1.055) ** 2.4)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(pixels.ravel())
    image.update()
    n = node(tree, "TexImage")
    n.image = image
    return n.outputs[0]


def thin_skin(mat, transmission, density, view=0):
    tree = mat.node_tree
    links = tree.links
    bs = tree.nodes.get("Principled BSDF")
    scatter = node(tree, "BsdfTranslucent")
    if isinstance(density, tuple):
        scatter.inputs[0].default_value = density
    else:
        links.new(density, scatter.inputs[0])
    mix = node(tree, "MixShader")
    mix.inputs[0].default_value = transmission
    links.new(bs.outputs[0], mix.inputs[1])
    links.new(scatter.outputs[0], mix.inputs[2])
    if view:
        through = node(tree, "BsdfTransparent")
        air = node(tree, "MixShader")
        air.inputs[0].default_value = view
        links.new(mix.outputs[0], air.inputs[1])
        links.new(through.outputs[0], air.inputs[2])
        mix = air
    links.new(mix.outputs[0], tree.nodes.get("Material Output").inputs[0])


def garden():
    for name in ["garden lantern paper", "celadon glaze", "honey ash"]:
        scene.objects["kitchen_garden__" + name].hide_render = True
    parts = json.loads((out / "parts.json").read_text())
    assert len(parts) == 19 and sum(len(p["i"]) for p in parts) == 14124 * 3
    for p in parts:
        name = p["name"]
        xyz = np.array(p["p"]).reshape((-1, 3))[:, [0, 2, 1]]
        xyz[:, 1] *= -1
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(xyz.tolist(), [], np.array(p["i"]).reshape((-1, 3)).tolist())
        mesh.update()
        if p["uv"]:
            uv = mesh.uv_layers.new(name="browser")
            coords = np.array(p["uv"], dtype=np.float32).reshape((-1, 2))[p["i"]]
            uv.data.foreach_set("uv", coords.ravel())
        ob = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(ob)
        if not any(s in name for s in ["leaves", "ash-stand", "gravel", "stone"]):
            mesh.shade_smooth()
        mat = material(name, p["rgb"], p["r"])
        mesh.materials.append(mat)
        tree = mat.node_tree
        if p["map"]:
            tex = map_pixels(name, tree, p["map"], True)
            bs = tree.nodes.get("Principled BSDF")
            tree.links.new(tex, bs.inputs["Base Color"])
            normal = node(tree, "NormalMap")
            normal.inputs[0].default_value = p["strength"][0]
            tree.links.new(map_pixels("furrows", tree, p["normal"]), normal.inputs[1])
            tree.links.new(normal.outputs[0], bs.inputs["Normal"])
        if p["ribs"]:
            thin_skin(mat, 0.74, map_pixels("washi", tree, p["ribs"]))
            assert np.max(np.abs((xyz.max(0) + xyz.min(0)) / 2 - [-7.27, -5.06, -0.349])) < 0.002
    bpy.context.view_layer.update()


def pane_shadow():
    # The original modelling glass is opaque. Keep its frame and pass direct and bounced light through the panes.
    tree = bpy.data.materials["facade low-iron glass"].node_tree
    surface = next(o for o in tree.nodes if o.type == "OUTPUT_MATERIAL").inputs["Surface"]
    original = surface.links[0].from_socket
    mask = node(tree, "MixShader")
    mask.inputs[0].default_value = 0.958
    tree.links.new(original, mask.inputs[1])
    tree.links.new(node(tree, "BsdfTransparent").outputs[0], mask.inputs[2])
    tree.links.new(mask.outputs[0], surface)


def night(capped):
    scene.world = bpy.data.worlds.new("Distant cool sky")
    scene.world.color = (0.016, 0.024, 0.042)
    lamp = bpy.data.lights.new("Paper centre", type="POINT")
    lamp.energy = 5
    lamp.color = (1, 0.62, 0.34)
    lamp.shadow_soft_size = 0.003
    ob = bpy.data.objects.new(lamp.name, lamp)
    scene.collection.objects.link(ob)
    ob.location = (-7.27, -5.06, -0.349)
    if capped:
        bpy.ops.mesh.primitive_circle_add(
            vertices=64, radius=0.038, fill_type="NGON", location=(-7.27, -5.06, -0.185)
        )
        mask = bpy.context.object
        mask.name = "Collar stop"
        mask.visible_camera = False
        mask.data.materials.append(material("Black stop", (0, 0, 0)))


def wall(plaster):
    fin = scene.objects["core_finish_bedchamber_rock_fin__La Jolla bluff sandstone"]
    face = fin.data.polygons[0]
    assert face.normal.x < -0.999 and abs(face.area - 4.4385) < 0.001 and abs(face.center.x + 5.45) < 0.0001
    if plaster:
        fin.data.materials.append(material("Lime wash", (0.817, 0.755, 0.641), 0.91))
        face.material_index = len(fin.data.materials) - 1


def stair(variant):
    # The canopy is four independent pitched leaves. Intersect actual triangles
    # at the working width, not a nominal parabola above the stand.
    from mathutils.bvhtree import BVHTree

    leaf = scene.objects["core_entry_leaf_laminated_glass__facade low-iron glass"]
    mesh = leaf.data
    mesh.calc_loop_triangles()
    assert len(mesh.loop_triangles) == 408
    skin = material("Fluted glass", (0.74, 0.69, 0.54), 0.47)
    clear = variant == "clear"
    thin_skin(skin, 0.71, (0.87, 0.85, 0.76, 1), 0.935 if clear else 0.26)
    leaf.data.materials[0] = skin
    if clear:
        return
    bronze = material("Brushed bronze", (0.33, 0.168, 0.052), 0.35)
    bronze.node_tree.nodes.get("Principled BSDF").inputs["Metallic"].default_value = 0.57
    ribs = bpy.data.curves.new("Fold stays", "CURVE")
    ribs.dimensions = "3D"
    ribs.bevel_depth = 0.0045
    ribs.bevel_resolution = 1
    ribs.use_fill_caps = True
    for _ in range(4):
        ribs.materials.append(bronze)
    scene.collection.objects.link(bpy.data.objects.new("Fold stays", ribs))
    folded = variant == "ridge"
    if folded:
        # Raise the centre crease of each leaf. Keep all outer vertices
        # fixed. The inner ring meets the ridge on the two existing spokes.
        for j, cy in enumerate([-31.8, -30.50, -29.20, -27.90]):
            first = j * 69
            assert abs(mesh.vertices[first + 34].co.y - cy) < 0.0001
            for v in list(mesh.vertices)[first : first + 35]:
                u = (v.co.x + 0.115) / 1.69
                t = (v.co.y - cy) / 0.92
                v.co.z += 0.055 * (1 - abs(t) / math.sqrt(max(0.01, 1 - u * u))) * (1 - u * u)
        mesh.update()
        mesh.calc_loop_triangles()
        mesh.shade_flat()
        # Keep the existing supporting bronze, add a warmer central rib.
        for o in scene.objects:
            if o.name.startswith("core_entry_leaf_rims"):
                for slot in o.material_slots:
                    slot.material = bronze
    surfaces = []
    vertices = [leaf.matrix_world @ v.co for v in mesh.vertices]
    for k, cy in enumerate([-31.8, -30.50, -29.20, -27.90]):
        faces = [
            f.vertices[:]
            for f in mesh.loop_triangles
            if abs(sum(vertices[i].y for i in f.vertices) / 3 - cy) < 0.94
            and all(abs(vertices[i].y - cy) < 0.93 for i in f.vertices)
        ]
        # Identify the component by connected vertices, so the two tips
        # of the overlapping next leaf cannot intercept the probe.
        seed = min(
            range(len(vertices)), key=lambda i: (vertices[i].x + 0.115) ** 2 + (vertices[i].y - cy) ** 2
        )
        group = {seed}
        for _ in range(4):
            for f in faces:
                if group.intersection(f):
                    group.update(f)
        faces = [f for f in faces if set(f) <= group]
        assert len(faces) == 102
        surface = BVHTree.FromPolygons(vertices, faces, all_triangles=True)
        for other in surfaces:
            assert not surface.overlap(other), "Crossed leaves"
        surfaces.append(surface)

        def hit(x, y):
            return surface.ray_cast((x, y, 13), (0, 0, -1), 4)[0]

        # A central folded seam and slender paired glazing bars taper
        # toward the inlet. Each end seats inside the original bronze rim.
        if folded:
            spine = ribs.splines.new("POLY")
            spine.material_index = k
            spine.points.add(96)
            for p, t in zip(spine.points, np.linspace(-0.999, 0.999, 97)):
                pt = hit(-0.115 + 1.69 * t, cy)
                pt.z -= 0.002
                p.co = (*pt, 1)
                p.radius = 2.1
        for i in range(-36, 37) if folded else range(-11, 12):

            def at(t):
                u = i / 37 * (1 + 0.105 * t) if folded else i / 12 * (1 + 0.13 * t)
                return hit(-0.115 + 1.69 * u, cy + 0.92 * t)

            ends = []
            for sign in [-1, 1]:
                lo, hi = 0, 1
                for _ in range(17):
                    mid = (lo + hi) * 0.5
                    if at(sign * mid) is None:
                        hi = mid
                    else:
                        lo = mid
                ends.append(lo * sign)
            curve = ribs.splines.new("POLY")
            curve.material_index = k
            curve.points.add(60)
            for p, t in zip(curve.points, np.linspace(*ends, 61)):
                pt = at(t)
                pt.z -= 0.003
                p.co = (*pt, 1)
                p.radius = 1.9 if i == 0 else (1.28 if i % 4 == 0 else 0.65)
                if folded:
                    p.radius = 1.25 if i % 12 == 0 else 0.21
    print("Stays", len(ribs.splines), flush=True)


job = sys.argv[sys.argv.index("--") + 1]

if job == "check":
    from collections import Counter

    garden()
    for ob in scene.objects:
        if ob.hide_render:
            ob.hide_viewport = True
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()

    def cast(pos, d, glass=False):
        start = Vector(pos)
        for i in range(12):
            hit, p, n, index, o, m = scene.ray_cast(dg, start, d)
            if not hit:
                return "sky", None
            if not glass or not o.name.endswith("facade low-iron glass"):
                return o.name, p
            start = p + d * 0.0003
        raise RuntimeError("Deep glazing")

    fin = scene.objects["core_finish_bedchamber_rock_fin__La Jolla bluff sandstone"]
    eye = Vector((-7.681, -5.36, 0.575))
    wallpts = []
    for y in np.arange(-6.23, -3.46, 0.05):
        for z in np.arange(-0.17, 1.33, 0.05):
            pt = Vector((-5.45, y, z))
            n, p = cast(eye, (pt - eye).normalized())
            if n == fin.name and (p - pt).length < 0.0001:
                wallpts.append(p - Vector((0.0003, 0, 0)))

    def seat():
        for x in np.arange(-6.29, -5.56, 0.02):
            for y in np.arange(-5.84, -4.36, 0.02):
                o, p = cast((x, y, -0.39), Vector((0, 0, -1)))
                if o == "kitchen_garden__linen":
                    yield p + Vector((0, 0, 0.0003))

    seatpts = list(seat())
    for t in (900, 1020):
        d = shore.native(
            json.loads((out / ("tea-garden" + str(t) + ".json")).read_text())["sun"]["towardWorld"]
        ).normalized()
        for name, pts in [("face", wallpts), ("linen", seatpts)]:
            hits = (
                Counter(cast(pt, d, True)[0] for pt in pts)
                if name != "face" or d.x < 0
                else Counter(backfacing=len(pts))
            )
            print("Light", t, name, len(pts), hits, flush=True)
    light = Vector((-7.27, -5.06, -0.349))
    for a in [0, 12.57, 13]:
        d = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a))))
        print("Aperture", a, cast(light, d))
    for x, y in [(-6.645, -5.130), (-6.622, -5.020)]:
        row = []
        for a in np.arange(0, math.tau - 0.001, math.pi / 6):
            vx, vy = x + 0.022 * math.cos(a), y + 0.022 * math.sin(a)
            # From opposite directions either side of the contact. Test the actual
            # turned foot vertices and tray, without tunnelling past shared faces.
            tray = scene.objects["tea-garden-tray"]
            cup = scene.objects["tea-garden-yunomi-" + ("1" if x < -6.63 else "2")]
            foot = cup.ray_cast((vx, vy, -0.69), (0, 0, 1))
            top = tray.ray_cast((vx, vy, -0.658), (0, 0, -1))
            assert top[0] and foot[0]
            row.append(1000 * (foot[1].z - top[1].z))
        print("Contact mm", x, len(row), min(row), max(row))
        assert max(map(abs, row)) < 0.01
        print("Pot path", x, cast(light, (Vector((x, y, -0.679)) - light).normalized()))
        d = (Vector((x, y, -0.679)) - light).normalized()
        print("After paper", x, cast(light + d * 0.2, d))
    for o in scene.objects:
        if o.type == "MESH" and o.name.startswith("core_entry_landscape_"):
            print("Planting", o.name, len(o.data.loop_triangles))

    def checks():
        from mathutils.bvhtree import BVHTree

        def fixed():
            return {
                o.name: [(o.matrix_world @ v.co).to_tuple() for v in o.data.vertices]
                for o in scene.objects
                if o.type == "MESH"
                and (
                    o.name.startswith("core_entry_landscape_")
                    or o.name.startswith("core_entry_leaf_")
                    and "glass" not in o.name
                )
            }

        frozen = fixed()
        leaf = scene.objects["core_entry_leaf_laminated_glass__facade low-iron glass"]
        original = [v.co.copy() for v in leaf.data.vertices]
        stair("ridge")
        bpy.context.view_layer.update()
        assert frozen == fixed()
        assert all(
            a == v.co or (v.co.x == a.x and v.co.y == a.y and v.co.z > a.z)
            for a, v in zip(original, leaf.data.vertices)
        )
        assert all(original[i] == leaf.data.vertices[i].co for i in range(276) if i % 69 >= 35)
        dg = bpy.context.evaluated_depsgraph_get()

        def tree(ob):
            return BVHTree.FromObject(ob, dg)

        panel = tree(leaf)
        strips = tree(scene.objects["Fold stays"])
        rims = tree(scene.objects["core_entry_leaf_rims__dark bronze"])
        for ob in scene.objects:
            if ob.name.startswith("core_entry_landscape_") and ob.type == "MESH":
                garden = tree(ob)
                assert not (panel.overlap(garden) or strips.overlap(garden)), ob.name
        parts = []
        for j in range(4):
            verts = [v.co.copy() for v in leaf.data.vertices]
            tris = [list(f.vertices) for f in leaf.data.loop_triangles if f.vertices[0] // 69 == j]
            assert len(tris) == 102
            parts.append(BVHTree.FromPolygons(verts, tris, all_triangles=True))
        yz = scene.objects["core_entry_leaf_rims__dark bronze"].data
        ribs = scene.objects["Fold stays"].evaluated_get(dg).to_mesh()
        for name, mesh in [("rims", yz), ("ribs", ribs)]:
            vertices = [v.co.copy() for v in mesh.vertices]
            mesh.calc_loop_triangles()
            group = [[] for _ in parts]
            for f in mesh.loop_triangles:
                if name == "ribs":
                    # Use each swept bar's slot, including its end caps.
                    j = f.material_index
                else:
                    x, y, z = sum((vertices[i] for i in f.vertices), Vector((0, 0, 0))) / 3

                    def error(i):
                        u = (x + 0.115) / 1.69
                        v = (y + 31.8 - i * 1.3) / 0.92
                        return abs(z - ([10.724, 10.503, 10.372, 9.661][i] + 0.17 * u)) + abs(
                            math.hypot(u, v) - 1
                        )

                    j = min(range(4), key=error)
                group[j].append(list(f.vertices))
            assert all(group)
            for j, faces in enumerate(group):
                strips_j = BVHTree.FromPolygons(vertices, faces, all_triangles=True)
                overlaps = [len(strips_j.overlap(leaf_i)) for leaf_i in parts]
                print("Skin contacts", name, j, overlaps)
                assert sum(overlaps) == overlaps[j]

        # Height relative to the actual floor, with sample spacing 20 mm.
        down = Vector((0, 0, -1))
        hits = Counter()
        rows = []
        for x in np.arange(-0.905, 1.296, 0.02):
            for y in np.arange(-32.72, -26.979, 0.02):
                o, p = cast((x, y, 9.1), down)
                if not p:
                    continue
                hits[o] += 1
                if o in {
                    "core_arrival_B_treads__pale oak",
                    "core_arrival_B_portal_plinth",
                    "core_garden_threshold_apron_flags",
                }:
                    rows.append((p.z, x, y))
        print("Floors", hits.most_common(9), len(rows))
        for name, t in [("glass", panel), ("stays", strips), ("rim", rims)]:
            air = []
            for floor, x, y in rows:
                pt = t.ray_cast((x, y, 9.1), (0, 0, 1))[0]
                if pt:
                    air.append((pt.z - floor, pt.z, floor, x, y))
            assert min(air)[0] > 2.1
            print(name, len(air), min(air), min(a for a in air if abs(a[3] - 0.195) < 0.191))

    checks()

    print("Checked fit and shadow paths", flush=True)
else:
    name, variant = job.split("-")
    assert (
        (name in {"tea900", "tea1020", "tea1155"} and variant in {"live", "lime"})
        or (name in {"tea900", "tea1020"} and variant == "cut")
        or (name == "tea1155" and variant in {"cap", "closed", "up", "feet", "stopped"})
        or (name in {"stair900", "stair1020"} and variant in {"clear", "fold", "ridge"})
    )

    entry = name.startswith("stair")
    minute = int(name[5:] if entry else name[3:])
    b = json.loads((out / (("outside" if entry else "tea-garden") + str(minute) + ".json")).read_text())
    if not entry:
        a = b["freeLook"]
        h, p = a["yaw"], a["pitch"]
        assert h == 2.1 and p == -0.81 and b["fov"] == 76
        b["target"] = (
            Vector(a["position"])
            + Vector([math.sin(h) * math.cos(p), math.sin(p), math.cos(h) * math.cos(p)])
        ).to_tuple()
        garden()
        wall(variant == "lime")
    else:
        stair(variant)
    if variant == "cut":
        # Isolate the roof cutaway at the tea garden landing.
        for key in ["core_bathwing_liftaway_roof", "core_estate_library_liftaway_roof"]:
            scene.objects[key].hide_render = True
    pane_shadow()
    receipt = {"browser": b}
    if minute == 1155:
        night(variant in {"cap", "closed", "stopped"})
    else:
        assert max(abs(a - bb) for a, bb in zip(b["day"]["direction"], b["sun"]["towardWorld"])) < 0.002
        shore.illumination(scene, receipt)
    w, h = 1280, 800
    if variant in {"up", "closed", "feet", "stopped"}:
        w, h = 864, 540
        if variant in {"up", "closed"}:
            b.update(camera=[-7.1, 0.005, 5.47], target=[-7.27, 1.34, 5.06], fov=46)
        else:
            b.update(camera=[-6.33, -0.503, 5.212], target=[-6.635, -0.65, 5.076], fov=27)
    shore.camera(scene, receipt, w, h)
    bpy.context.view_layer.update()
    print("Plate", job, list(scene.camera.location), flush=True)
    scene.render.engine = "CYCLES"
    cp = bpy.context.preferences.addons["cycles"].preferences
    cp.compute_device_type = "OPTIX"
    cp.get_devices()
    for dev in cp.devices:
        dev.use = dev.type == "OPTIX"
    assert any(d.use for d in cp.devices)
    scene.cycles.device = "GPU"
    scene.cycles.samples = (
        (192 if variant in {"up", "closed", "feet", "stopped"} else 96) if minute == 1155 else 48
    )
    scene.cycles.seed = 94
    scene.cycles.max_bounces = 11
    scene.cycles.diffuse_bounces = 5
    scene.cycles.glossy_bounces = 5
    scene.cycles.transmission_bounces = 8
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_use_gpu = False
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.use_border = False
    scene.render.use_compositing = False
    scene.render.use_sequencer = False
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 8
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -0.35 if entry else (2.55 if minute != 1155 else 2.1)
    if variant in {"feet", "stopped"}:
        scene.view_settings.exposure = 3.7
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "16"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str(out / (job + ".png"))
    bpy.ops.render.render(write_still=True)
