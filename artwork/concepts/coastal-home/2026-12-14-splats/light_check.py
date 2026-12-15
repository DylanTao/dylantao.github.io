"""Small paired CPU renders for the upper-library lantern. Run in a clean background process."""

from math import pi
import sys
from pathlib import Path

import bpy
import numpy as np

if not bpy.app.background or bpy.app.version < (5, 3, 0):
    raise RuntimeError("Use Blender 5.3+ in a new background process")
args = sys.argv[sys.argv.index("--") + 1:]
folder = Path(args[0]).resolve(strict=True)
source = (folder / "lantern.ply").resolve(strict=True)
out = folder / "side-light"
out.mkdir(exist_ok=True)
if "--save" in args and (out / "Lantern.blend").exists():
    raise FileExistsError(out / "Lantern.blend")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 48
scene.cycles.seed = 7
scene.cycles.use_denoising = False
scene.cycles.use_adaptive_sampling = False
scene.cycles.max_bounces = 0
scene.render.threads_mode = "FIXED"
scene.render.threads = 2
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = 288
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.dither_intensity = 0
scene.world = bpy.data.worlds.new("Black studio")
# Show the backdrop to the camera only. Keep it out of the lighting calculation.
world = scene.world.node_tree
background = next(n for n in world.nodes if n.type == "BACKGROUND")
background.inputs["Color"].default_value = (0.009, 0.025, 0.029, 1)
rays = world.nodes.new("ShaderNodeLightPath")
rays.location = (-520, 0)
world.links.new(rays.outputs["Is Camera Ray"], background.inputs["Strength"])
bpy.ops.wm.ply_import(filepath=str(source), forward_axis="Z", up_axis="NEGATIVE_Y", import_attributes=True, merge_verts=False)
(lamp,) = [o for o in scene.objects if o.type == "POINTCLOUD"]
if lamp.data.type != "GAUSSIAN_SPLAT" or len(lamp.data.attributes["position"].data) != 8266:
    raise RuntimeError("Reset the Lantern study before exporting")
bpy.ops.object.camera_add(location=(0, -1, 0), rotation=(pi / 2, 0, 0))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 0.424
bpy.ops.object.light_add(type="POINT", location=(-0.35, -0.35, 0.25))
light = bpy.context.object.data
light.name = bpy.context.object.name = "Side light"
light.shadow_soft_size = 0.065
light.color = (1, 1, 1)


def material(mixed):
    mat = bpy.data.materials.new("Paper" if mixed else "Resolved colour")
    tree = mat.node_tree
    tree.nodes.clear()
    output = tree.nodes.new("ShaderNodeOutputMaterial")
    attr = tree.nodes.new("ShaderNodeAttribute")
    # Blender resolves the colour. Raw radiance:base contains signed coefficients.
    attr.attribute_name = "radiance"
    attr.location = (-560, 40)
    glow = tree.nodes.new("ShaderNodeEmission")
    glow.location = (-300, 130)
    tree.links.new(attr.outputs["Color"], glow.inputs["Color"])
    glow.inputs["Strength"].default_value = 0.25 if mixed else 1
    surface = glow.outputs[0]
    if mixed:
        diffuse = tree.nodes.new("ShaderNodeBsdfDiffuse")
        diffuse.location = (-300, -90)
        tree.links.new(attr.outputs["Color"], diffuse.inputs["Color"])
        both = tree.nodes.new("ShaderNodeAddShader")
        tree.links.new(surface, both.inputs[0])
        tree.links.new(diffuse.outputs[0], both.inputs[1])
        surface = both.outputs[0]
    output.location = (230, 0)
    tree.links.new(surface, output.inputs["Surface"])
    return mat


for label in ("native", "resolved", "paper"):
    if label != "native":
        lamp.data.materials.clear()
        lamp.data.materials.append(material(label == "paper"))
        lamp.active_material.use_fake_user = True
    for watts in (0, 5):
        light.energy = watts
        scene.render.filepath = str(out / f"{label}-{watts}.png")
        bpy.ops.render.render(write_still=True)


def read_frame(name):
    image = bpy.data.images.load(str(out / (name + ".png")), check_existing=False)
    try:
        image.colorspace_settings.name = "Non-Color"
        pixels = np.empty(288 * 288 * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        return np.rint(pixels.reshape(288, 288, 4)[::-1, :, :3] * 255).astype(np.int16)
    finally:
        bpy.data.images.remove(image)


# Compare decoded 8-bit samples, excluding PNG metadata, with a one-level tolerance.
control = read_frame("native-0")
for label in ("native-5", "resolved-0", "resolved-5"):
    deviation = np.abs(read_frame(label) - control).max()
    print(label, "maximum difference from native off", int(deviation))
    if deviation > 1:
        raise RuntimeError("Resolved colour or lighting control changed")
off, on = read_frame("paper-0"), read_frame("paper-5")
changed = (np.abs(on - off).max(axis=2) > 16).sum()
print("Pixels changing by over 16 in any channel", int(changed), "of", on.shape[0] * on.shape[1])
# Opposite patches of the same panel and its contrasting equatorial band.
for label, frame in (("off", off), ("on", on)):
    left = frame[106:130, 54:78].mean(axis=(0, 1))
    band = frame[143:145, 54:78].mean(axis=(0, 1))
    print(label, "left paper", left.round(1), "band", band.round(1))
    if left[0] - left[2] < 20 or left[1] - band[1] < 20:
        raise RuntimeError("Warm colour or hoop contrast lost")
delta = on - off
left_gain = delta[106:130, 54:78].mean()
right_gain = delta[106:130, 210:234].mean()
print("Mean RGB gain left and right", round(left_gain, 1), round(right_gain, 1))
if left_gain - right_gain < 15:
    raise RuntimeError("Missing directional response")

# Optional editable example. Leave the imported axes intact and never overwrite a project.
if "--save" in args:
    target = out / "Lantern.blend"
    bpy.ops.object.select_all(action="DESELECT")
    lamp.select_set(True)
    bpy.context.view_layer.objects.active = lamp
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_perspective = "CAMERA"
    scene.render.filepath = "//experiment-"
    bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
