"""Compare light on a matte card below two versions of the upper-library shade.

Run with Blender 5.3+ in a fresh background process. No scene data is saved.
"""
import math
from pathlib import Path
import sys

import bpy
import numpy as np


if not bpy.app.background or bpy.app.version < (5, 3, 0):
    raise RuntimeError("Use Blender 5.3+ in a fresh background process")
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve(strict=True) / "reading-plane"
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 48
scene.cycles.seed = 13
scene.cycles.use_adaptive_sampling = False
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 3
scene.render.threads_mode = "FIXED"
scene.render.threads = 2
scene.render.resolution_percentage = 100
size = 192
scene.render.resolution_x = scene.render.resolution_y = size
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.dither_intensity = 0
scene.world = bpy.data.worlds.new("Dark room")
next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND").inputs["Strength"].default_value = 0

# Millimetres from bin/coastal_private_reading.py and section.mjs. Put the
# lower ring at Z = 0. The two copies differ only by the lower cap.
rings = [(0, 25), (25, 95), (80, 150), (160, 170), (235, 147), (290, 90), (320, 25)]
points, sides = [], []
for i, (h, radius) in enumerate(rings):
    for j in range(16):
        a = math.tau * j / 16
        points.append((radius * math.cos(a) / 1000, radius * math.sin(a) / 1000, h / 1000))
        if i:
            u, v = 16 * (i - 1) + j, 16 * (i - 1) + (j + 1) % 16
            sides.extend([(u, v, v + 16), (u, v + 16, u + 16)])
sides.extend((96, 96 + j, 97 + j) for j in range(1, 15))
bottom = [(0, j + 1, j) for j in range(1, 15)]
assert (len(sides), len(sides + bottom)) == (206, 220)


def surface(name, reflect, scatter=None):
    mat = bpy.data.materials.new(name)
    tree = mat.node_tree
    tree.nodes.clear()
    link = tree.links.new
    diffuse = tree.nodes.new("ShaderNodeBsdfDiffuse")
    diffuse.inputs["Color"].default_value = (*reflect, 1)
    output = diffuse.outputs[0]
    if scatter:
        through = tree.nodes.new("ShaderNodeBsdfTranslucent")
        through.inputs["Color"].default_value = (*scatter, 1)
        mixed = tree.nodes.new("ShaderNodeAddShader")
        link(output, mixed.inputs[0])
        link(through.outputs[0], mixed.inputs[1])
        output = mixed.outputs[0]
    link(output, tree.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    return mat


# Illustrative thin paper. The measured profile supplies no optical constants.
paper = surface("Paper", (0.45, 0.41, 0.35), (0.35, 0.30, 0.23))
mesh = bpy.data.meshes.new("Reading shade")
mesh.from_pydata(points, [], sides + bottom)
shade = bpy.data.objects.new("Lantern", mesh)
scene.collection.objects.link(shade)
mesh.materials.append(paper)
bpy.ops.mesh.primitive_plane_add(size=0.6, location=(0, 0, -0.34))
bpy.context.object.data.materials.append(surface("Card", (0.8, 0.8, 0.8)))
bpy.ops.object.camera_add(location=(0, 0, -0.02))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 0.44
scene.camera.data.clip_start = 0.001
# Nine samples of a warm line, with half-weight endpoints. Three watts in
# total is a study setting, independent of the website's shader units.
sources = []
for j in range(9):
    bpy.ops.object.light_add(type="POINT", location=(0, 0, 0.075 + j * 0.020))
    source = bpy.context.object.data
    source.shadow_soft_size = 0.004
    source.color = (1, 0.74, 0.5)
    source.energy = 0
    sources.append(source)

yy, xx = np.indices((size, size)) + 0.5 - size / 2
radius = np.hypot(xx, yy) * 440 / size
centre = radius < 40
outer = (radius >= 160) & (radius < 200)


profiles = {}
plot_only = "--plot-only" in sys.argv[sys.argv.index("--") + 1:]


def measure(name):
    # Capture the same frame as linear floats for comparisons and as a PNG for inspection.
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.filepath = str(out / (name + ".exr"))
    if not plot_only:
        bpy.ops.render.render(write_still=True)
    frame = bpy.data.images.load(scene.render.filepath, check_existing=False)
    samples = np.empty(size * size * 4, np.float32)
    frame.pixels.foreach_get(samples)
    linear = samples.reshape(size, size, 4)[:, :, :3] @ [0.2126, 0.7152, 0.0722]
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "8"
    if not plot_only:
        bpy.data.images["Render Result"].save_render(str(out / (name + ".png")), scene=scene)
    profiles[name] = linear
    bpy.data.images.remove(frame)
    means = linear[centre].mean(), linear[outer].mean()
    print(name, "mean linear Y centre and outer", *(round(float(v), 6) for v in means))
    return means


dark = measure("off")
for j, source in enumerate(sources):
    source.energy = 3 / 8 * (0.5 if j in (0, 8) else 1)
closed = measure("closed")
mesh.clear_geometry()
mesh.from_pydata(points, [], sides)
mesh.update()
opened = measure("open")
if max(dark) > 1e-6 or min(closed) <= 0 or opened[0] <= closed[0] or opened[0] / closed[0] <= opened[1] / closed[1]:
    raise RuntimeError("The card did not show a concentrated response to opening the base")


# Average across annuli to expose the spatial profile behind the sampling noise.
def curve(frame):
    samples = []
    for r in range(0, 216, 8):
        y = frame[(radius >= r) & (radius < r + 8)].mean()
        samples.append(f"{xpos(r + 4):.1f},{ypos(y):.1f}")
    return " ".join(samples)


def xpos(r):
    return 90 + 800 * r / 216


def ypos(value):
    return 400 - value * 800


def label(x, y, text, anchor="start", colour="#344644"):
    return f'<text x="{x:.1f}" y="{y:.1f}" fill="{colour}" text-anchor="{anchor}">{text}</text>'


svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 940 490" role="img" aria-labelledby="title description">',
    '<title id="title">Light on the card beneath the lantern</title>',
    '<desc id="description">With the lower cap removed, the centre grows brighter. The curves meet outside the central pool.</desc>',
    '<rect width="940" height="490" fill="#f8f6ef"/>',
    '<g font-family="system-ui, sans-serif" font-size="16">',
    label(90, 42, "Mean linear luminance  /  relative units"),
    label(890, 467, "Distance from the centre (mm)", "end"),
]
for start, end in ((0, 40), (160, 200)):
    svg.append(f'<rect x="{xpos(start):.1f}" y="80" width="{xpos(end)-xpos(start):.1f}" height="320" fill="#ebe8de"/>')
for tick in range(5):
    y = ypos(tick / 10)
    svg.append(f'<path d="M90 {y:.0f}H890" stroke="#d3d5ca"/>')
    svg.append(label(72, y + 5, f"{tick/10:.1f}", "end"))
for r in range(0, 201, 40):
    svg.append(label(xpos(r), 428, str(r), "middle"))
for i, (name, colour, dash) in enumerate((("open", "#b55226", "none"), ("closed", "#18625f", "8 5"))):
    x = 523 + i * 195
    svg.extend([
        f'<g stroke="{colour}" fill="none" stroke-width="3" stroke-dasharray="{dash}" stroke-linejoin="round">',
        f'<polyline points="{curve(profiles[name])}"/>',
        f'<path d="M{x} 36h38"/></g>',
        label(x + 50, 42, "Open base" if i == 0 else "Paper cap", colour=colour),
    ])
svg.append('</g></svg>')
(out / "reading-plane.svg").write_text("\n".join(svg) + "\n", encoding="utf-8")
