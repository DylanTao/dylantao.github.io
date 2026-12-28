"""Replace the free arm by a picture light over the study pinboard.
Run on 3f1fbf4e7 with Blender 4.5.9. Pass a scratch directory after --.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
obj = bpy.data.objects["library_refined_hearth__brushed brass"]
assert obj.location[:] == (0.0, -8.0, 0.0)
old = obj.data
assert len(old.vertices) == 20 and old.users == 1
assert old.materials[0].name == "brushed brass"
bm = bmesh.new()


def spindle(center, axis, sections, steps=10):
    """Turn a closed profile along a web axis. Heights use Y and depth uses Z."""
    rings = []
    for start, radius in sections:
        ring = []
        for k in range(steps):
            a = math.tau * k / steps
            p = list(center)
            p[axis] += start
            p[(axis + 1) % 3] += math.cos(a) * radius
            p[(axis + 2) % 3] += math.sin(a) * radius
            ring.append(bm.verts.new((p[0], 8 - p[2], p[1])))
        if rings:
            prev = rings[-1]
            for i in range(steps):
                j = (i + 1) % steps
                face = bm.faces.new([prev[i], prev[j], ring[j], ring[i]])
                face.smooth = abs(start - sections[len(rings) - 1][0]) > 0.001
        rings.append(ring)
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


# The board had been fixed to the study's former wooden screen, now
# absent. Both oak rails meet the actual limestone wall at X = -12.55.
for material, count in (("cork board", 96), ("sketch paper", 48), ("pale oak", 192)):
    part = bpy.data.objects["study__" + material]
    vertices = part.data.vertices
    selection = {
        v.index
        for v in vertices
        if -1.76 < v.co.x < -1.70 and 2.739 < -v.co.y < 3.57 and 4.15 < v.co.z < 4.695
    }
    assert len(selection) == count
    assert not any(
        (a in selection) != (b in selection) for a, b in (e.vertices for e in part.data.edges)
    )
    for i in selection:
        vertices[i].co.x -= 0.398
    part.data.update()

# Small brass tacks catch the sky at the top edge of each of the six existing sheets.
for dz, y, h in (
    (0.25, 0.1, 0.12),
    (0.05, 0.12, 0.16),
    (-0.17, 0.09, 0.13),
    (0.2, -0.12, 0.11),
    (-0.05, -0.1, 0.13),
    (-0.25, -0.13, 0.1),
):
    spindle(
        (-12.525, 1.82 + y + h / 2 - 0.016, 4.45 + dz),
        0,
        [(-0.001, 0.0055), (0.002, 0.006), (0.004, 0.003)],
        8,
    )

# Two tiny upright supports lift the hood clear of the upper rail.
for z in (4.26, 4.64):
    spindle(
        (-12.535, 2.085, z),
        1,
        [(-0.001, 0.012), (0.007, 0.012), (0.013, 0.008), (0.096, 0.008), (0.104, 0.011)],
    )
    spindle((-12.535, 2.184, z), 0, [(-0.008, 0.009), (0.004, 0.01), (0.092, 0.009), (0.098, 0.013)])
# Rolled shade, with a raised lip just inside each end.
spindle(
    (-12.425, 2.177, 4.45),
    2,
    [
        (-0.293, 0.018),
        (-0.289, 0.034),
        (-0.28, 0.039),
        (-0.274, 0.039),
        (-0.271, 0.035),
        (0.271, 0.035),
        (0.274, 0.039),
        (0.28, 0.039),
        (0.289, 0.034),
        (0.293, 0.018),
    ],
    16,
)
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
assert all(edge.is_manifold for edge in bm.edges)
assert bm.calc_volume(signed=True) > 0
bm.to_mesh(old)
old.update()
bm.free()
print(obj.name, len(old.vertices), len(old.polygons))
# One packed grayscale drawing sheet. Preserve the six disconnected paper
# solids, with flat normals on each face so the notes don't read as domes.
paper = bpy.data.objects["study__sketch paper"]
sheets = paper.data
uv = sheets.uv_layers.new(name="Studies")
layout = (
    (-0.25, 0.1, 0.16, 0.12),
    (-0.05, 0.12, 0.13, 0.16),
    (0.17, 0.09, 0.18, 0.13),
    (-0.2, -0.12, 0.15, 0.11),
    (0.05, -0.1, 0.18, 0.13),
    (0.25, -0.13, 0.10, 0.10),
)
allocated = [0] * 6
for polygon in sheets.polygons:
    polygon.use_smooth = False
    y, z = polygon.center.y + 3.15, polygon.center.z - 4.42
    (i,) = [
        i
        for i, (cy, cz, w, h) in enumerate(layout)
        if abs(y - cy) < w / 2 + 0.001 and abs(z - cz) < h / 2 + 0.001
    ]
    allocated[i] += 1
    cy, cz, w, h = layout[i]
    for loop in polygon.loop_indices:
        p = sheets.vertices[sheets.loops[loop].vertex_index].co
        u = 0.5 + (p.y + 3.15 - cy) / w
        v = 0.5 + (p.z - 4.42 - cz) / h
        uv.data[loop].uv = ((i % 3 + 0.02 + 0.96 * u) / 3, (1 - i // 3 + 0.02 + 0.96 * v) / 2)
assert allocated == [6] * 6, allocated
sheets.update()
material = sheets.materials[0]
assert material.users == 1
graph = material.node_tree
image = bpy.data.images.load(str(out.parent / "studies.png"))
image.pack()
image.filepath_raw = "//studies.png"
texture = graph.nodes.new("ShaderNodeTexImage")
texture.image = image
texture.location = (-350, 120)
graph.links.new(texture.outputs["Color"], graph.nodes["Principled BSDF"].inputs["Base Color"])

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out / "fit.blend"), compress=True)
