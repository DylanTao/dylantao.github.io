"""Isolated CPU light study, plus triangle streams from the actual delivered GLB."""
from pathlib import Path
import json
import math
import sys

import bpy
import numpy as np
from mathutils import Vector, Matrix

if not bpy.app.background or bpy.app.version < (5, 3, 0):
    raise RuntimeError("Use a fresh Blender 5.3 or newer background process")
root = Path(__file__).resolve().parents[4]
source = root / ".jekyll-cache/visual-qa/lantern-roundtrip"
seed = 37 if "--repeat" in sys.argv else 13
out = source / "repeat" if seed == 37 else source
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 48
scene.cycles.seed = seed
scene.cycles.use_adaptive_sampling = scene.cycles.use_denoising = False
scene.cycles.max_bounces = 3
scene.render.threads_mode = "FIXED"
scene.render.threads = 2
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "Standard"
scene.render.dither_intensity = 0
scene.world = bpy.data.worlds.new("Black room")
scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0


def surface(name, rgb, scatter=None):
    mat = bpy.data.materials.new(name)
    tree = mat.node_tree
    tree.nodes.clear()
    diffuse = tree.nodes.new("ShaderNodeBsdfDiffuse")
    diffuse.inputs["Color"].default_value = (*rgb, 1)
    output = diffuse.outputs[0]
    if scatter:
        through = tree.nodes.new("ShaderNodeBsdfTranslucent")
        through.inputs["Color"].default_value = (*scatter, 1)
        mixed = tree.nodes.new("ShaderNodeAddShader")
        tree.links.new(output, mixed.inputs[0])
        tree.links.new(through.outputs[0], mixed.inputs[1])
        output = mixed.outputs[0]
    tree.links.new(output, tree.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    return mat


paper = surface("Paper", (0.45, 0.41, 0.35), (0.35, 0.30, 0.23))
brass = surface("Wire", (0.3, 0.15, 0.05))
cord = surface("Cord", (0.14, 0.10, 0.06))
orb = surface("Orb", (0.055, 0.25, 0.34))
bpy.ops.import_scene.gltf(filepath=str(root / "assets/models/home/room-library-upper.glb"))
native = {}
for obj in list(scene.objects):
    if obj.name.startswith("library-upper_reading_lantern__"):
        key = obj.name.split("__")[-1]
        obj.data.transform(Matrix.Translation(Vector((-0.65, 12.65, -4.94))) @ obj.matrix_world)
        obj.matrix_world = Matrix.Identity(4)
        obj.data.materials.clear()
        native[key] = obj
    else:
        bpy.data.objects.remove(obj, do_unlink=True)
delivered = [native[k] for k in ("private living washi diffuser", "brushed brass", "charcoal")]
for o, mat in zip(delivered, (paper, brass, cord)):
    o.data.materials.append(mat)
assert [len(o.data.polygons) for o in delivered] == [220, 332, 20]


def mesh(name, verts, faces, material):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(material)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


# Preserve the exported shell and top cap. Only remove triangles on the lower plane.
shell = delivered[0].data
verts = [v.co[:] for v in shell.vertices]
faces = [p.vertices[:] for p in shell.polygons if max(verts[i][2] for i in p.vertices) > -0.1599]
assert len(faces) == 206
matched = [mesh("Open paper", verts, faces, paper)]
rings = [(0, 25), (25, 95), (80, 150), (160, 170), (235, 147), (290, 90), (320, 25)]
for h, r in rings:
    bpy.ops.mesh.primitive_torus_add(
        major_segments=16, minor_segments=3, major_radius=r / 1000 + 0.002,
        minor_radius=0.0015, location=(0, 0, h / 1000 - 0.16))
    bpy.context.object.data.materials.append(brass)
    matched.append(bpy.context.object)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.002, depth=0.441, location=(0, 0, 0.3805))
bpy.context.object.data.materials.append(cord)
matched.append(bpy.context.object)
a = math.radians(34)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.093,
                                    location=(0.32 * math.sin(a), 0.32 * math.cos(a), -0.085))
ball = bpy.context.object
ball.data.materials.append(orb)
bpy.context.view_layer.update()


def geometry(objects, name):
    # Flat triangle corners and material slots in the RUB viewer frame.
    stream = []
    for obj in objects:
        group = [paper, brass, cord, orb].index(obj.data.materials[0])
        obj.data.calc_loop_triangles()
        for tri in obj.data.loop_triangles:
            for i in tri.vertices:
                x, y, z = obj.matrix_world @ obj.data.vertices[i].co
                stream.extend((x, z, -y, group))
    np.asarray(stream, dtype="<f4").tofile(source / (name + ".bin"))
    return len(stream) // 12


triangles = {k: geometry(v, k) for k, v in (("delivered", delivered), ("matched", matched), ("orb", [ball]))}
clouds = {}
for stem, count in (("lantern", 8266), ("orb", 1470), ("lantern-and-orb", 9736)):
    bpy.ops.wm.spz_import(filepath=str(source / (stem + ".spz")))
    cloud = bpy.context.object
    assert cloud.type == "POINTCLOUD" and cloud.data.type == "GAUSSIAN_SPLAT"
    assert len(cloud.data.points) == count
    clouds[stem] = cloud
    cloud.hide_render = True
assert abs(clouds["lantern"].data.points[-1].co.z - 0.595) < 0.00013
assert abs(clouds["orb"].data.points[0].co.y - 0.32 * math.cos(a)) < 0.005
bpy.ops.wm.ply_import(filepath=str(source / "lantern.ply"), forward_axis="Z", up_axis="NEGATIVE_Y",
                      import_attributes=True, merge_verts=False)
original = bpy.context.object
assert original.type == "POINTCLOUD" and len(original.data.points) == 8266
original.hide_render = True
if "--extract" in sys.argv:
    print("Extracted", triangles)
    sys.exit(0)

bpy.ops.mesh.primitive_plane_add(size=0.6, location=(0, 0, -0.50))
page = bpy.context.object
page.data.materials.append(surface("Matte card", (0.8, 0.8, 0.8)))
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.clip_start = 0.001
sources = []
for i in range(9):
    bpy.ops.object.light_add(type="POINT", location=(0, 0, -0.085 + i * 0.020))
    light = bpy.context.object.data
    light.shadow_soft_size = 0.004
    light.color = (1, 0.74, 0.5)
    sources.append(light)
bpy.ops.object.light_add(type="POINT", location=(-0.35, -0.35, 0.25))
side = bpy.context.object.data
side.shadow_soft_size = 0.065


def frame(name, size):
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.filepath = str(out / (name + ".exr"))
    if "--analyze" not in sys.argv:
        bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(scene.render.filepath, check_existing=False)
    pixels = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    rgb = pixels.reshape(size, size, 4)[::-1, :, :3]
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "8"
    scene.view_settings.exposure = -1
    image.save_render(str(out / (name + ".png")), scene=scene)
    bpy.data.images.remove(image)
    return rgb @ [0.2126, 0.7152, 0.0722]


yy, xx = np.indices((192, 192)) + 0.5 - 96
radius = np.hypot(xx, yy) * 440 / 192
data = {"blender": bpy.app.version_string, "seed": seed, "triangles": triangles, "results": {}}
for name, objects in (("delivered", delivered), ("matched", matched), ("ply", [original]), ("spz", [clouds["lantern"]])):
    for obj in [*delivered, *matched, original, clouds["lantern"]]:
        obj.hide_render = obj not in objects
    ball.hide_render = True
    side.energy = 0
    camera.location = (0, 0, -0.18)
    camera.rotation_euler = (0, 0, 0)
    camera.data.ortho_scale = 0.44
    result = data["results"][name] = {}
    for watts in (0, 3):
        for i, light in enumerate(sources):
            light.energy = watts / 8 * (0.5 if i in (0, 8) else 1)
        card = frame(f"{name}-card-{watts}", 192)
        assert np.isfinite(card).all()
        result[f"card{watts}"] = [float(card[mask].mean()) for mask in
                                    (radius < 40, (radius >= 160) & (radius < 200))]
    camera.location = (0, -1.2, 0)
    camera.rotation_euler = (math.pi / 2, 0, 0)
    camera.data.ortho_scale = 0.45
    without = frame(f"{name}-side-0", 320)
    side.energy = 5
    with_side = frame(f"{name}-side-5", 320)
    result["sideDelta"] = float(np.abs(with_side - without)[100:220, 65:255].mean())
    print(name, result, flush=True)
(out / "lighting.json").write_text(json.dumps(data, indent=2) + "\n", encoding="utf8")
