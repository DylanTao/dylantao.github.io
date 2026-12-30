"""Transfer only the two inner wing sections into a pinned Blender master.
Usage: blender -b --factory-startup --disable-autoexec original.blend --python-exit-code 1 --python transfer.py -- rebuilt.blend path/to/out
"""

import sys
from hashlib import sha256
from pathlib import Path
import bpy

# Restrict the edit to the reviewed original. Save to a fresh destination.
expected = "ca682262f55141709868e95d1dc97275c4c651b0852a6aef323c123ead5d0a7c"
assert sha256(Path(bpy.data.filepath).read_bytes()).hexdigest() == expected
original_objects = set(bpy.data.objects)
source, root = [Path(p).resolve() for p in sys.argv[sys.argv.index("--") + 1 :]]
target = root / "assets/models/home/BrandtsCormorant.glb"
dest = root / "artwork/coastal-home/seabirds.blend"
target.parent.mkdir(parents=True, exist_ok=True)
dest.parent.mkdir(parents=True, exist_ok=True)
assert not target.exists() and not dest.exists()
rig = bpy.data.objects["BrandtsCormorant"]
body = rig.children[0]
existing = body.data
materials = list(existing.materials)
groups = [g.name for g in body.vertex_groups]
with bpy.data.libraries.load(str(source)) as (src, out):
    out.objects = ["BrandtsCormorant skin"]
sample = out.objects[0]


def inner(mesh):
    # WingTip also weights the wrist. Use the upper arm joints to identify the two full islands.
    wing = {mesh.vertex_groups[name].index for name in ("WingL", "WingR")}
    vertices = {v.index for v in mesh.data.vertices if any(g.group in wing for g in v.groups)}
    adjacent = [set() for v in mesh.data.vertices]
    for edge in mesh.data.edges:
        a, b = edge.vertices
        adjacent[a].add(b)
        adjacent[b].add(a)
    todo = list(vertices)
    while todo:
        for neighbor in adjacent[todo.pop()]:
            if neighbor not in vertices:
                vertices.add(neighbor)
                todo.append(neighbor)
    return vertices


points = []
weights = []
faces = []
colours = []
for part, keep, count in ((body, False, 72), (sample, True, 144)):
    mesh = part.data
    wing = inner(part)
    assert len(wing) == count, (len(wing), count)
    mapping = {}
    for v in mesh.vertices:
        if (v.index in wing) != keep:
            continue
        mapping[v.index] = len(points)
        points.append(tuple(v.co))
        weights.append([(part.vertex_groups[group.group].name, group.weight) for group in v.groups])
    for poly in mesh.polygons:
        if poly.vertices[0] not in mapping:
            continue
        faces.append((tuple(mapping[i] for i in poly.vertices), poly.material_index, poly.use_smooth))
        colours.extend(tuple(mesh.color_attributes["Coat"].data[k].color_srgb) for k in poly.loop_indices)
assert len(points) == len(existing.vertices) + 72
new = bpy.data.meshes.new(existing.name + " patched")
new.from_pydata(points, [], [row[0] for row in faces])
new.update()
for material in materials:
    new.materials.append(material)
for p, (_, index, smooth) in zip(new.polygons, faces):
    p.material_index = index
    p.use_smooth = smooth
layer = new.color_attributes.new(name="Coat", type="BYTE_COLOR", domain="CORNER")
assert len(colours) == len(layer.data)
for loop, value in zip(layer.data, colours):
    loop.color_srgb = value
name = existing.name
body.data = new
bpy.data.meshes.remove(existing)
new.name = name
for group in groups:
    if group not in body.vertex_groups:
        body.vertex_groups.new(name=group)
for i, pairs in enumerate(weights):
    for name, weight in pairs:
        body.vertex_groups[name].add([i], weight, "REPLACE")
assert len(body.vertex_groups) == 17
for i, v in enumerate(new.vertices):
    assert tuple(v.co) == points[i]
    assert [(body.vertex_groups[g.group].name, g.weight) for g in v.groups] == weights[i]
assert all(tuple(loop.color_srgb) == t for loop, t in zip(layer.data, colours))
for ob in set(bpy.data.objects) - original_objects:
    assert not ob.users_scene
    bpy.data.objects.remove(ob, do_unlink=True)
assert set(bpy.data.objects) == original_objects
before = rig.location.copy()
rig.location.x = 0
bpy.ops.object.select_all(action="DESELECT")
rig.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(
    filepath=str(target),
    export_format="GLB",
    use_selection=True,
    export_animations=False,
    export_skins=True,
    export_texcoords=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=7,
)
rig.location = before
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(dest))
print("RETAINED", len(points) - 144, "wing", 144, "bones", len(body.vertex_groups), "size", target.stat().st_size)
