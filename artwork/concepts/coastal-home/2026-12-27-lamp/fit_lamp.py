"""Translate only the counter lamp islands in the December 7 house.

Run from the repository root with Blender 4.5 and a new destination.
Both shades, both caps and both stands share the same three meshes.
"""
import hashlib
import json
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


SOURCE = "ffb611fa823a018b6ff5966a3fb8150bb7f5fa9e45d81753ee0cc376b0346f7b"
SHIFT = 0.18
LAMP = Vector((-11.815, 7.22, 1.279))


def one(part):
    matches = [o for o in bpy.context.scene.objects if o.name.startswith("core_speakeasy_" + part + "__")]
    assert len(matches) == 1, (part, matches)
    return matches[0]


def main(dest):
    assert bpy.app.version[:2] == (4, 5)
    src = Path(bpy.data.filepath)
    assert hashlib.sha256(src.read_bytes()).hexdigest() == SOURCE
    assert not dest.exists() and dest.suffix == ".blend"
    table = one("bar_top")
    mesh = table.data
    top = BVHTree.FromPolygons([table.matrix_world @ v.co for v in mesh.vertices],
                              [tuple(p.vertices) for p in mesh.polygons])
    receipt = {"from": list(LAMP), "shift": SHIFT, "meshes": {}}
    move = Vector((0, SHIFT, 0))
    for part in ("lamp_base", "lamp_cap", "parchment"):
        obj = one(part)
        mesh = obj.data
        before = [obj.matrix_world @ v.co for v in mesh.vertices]
        near = {i for i, p in enumerate(before) if (p - LAMP).length < 0.25}
        assert len(near) * 2 == len(before) > 0, (obj.name, len(near), len(before))
        assert all((e.vertices[0] in near) == (e.vertices[1] in near) for e in mesh.edges)
        assert mesh.users == 1 and not mesh.shape_keys
        delta = obj.matrix_world.inverted().to_3x3() @ move
        for i in near:
            mesh.vertices[i].co += delta
        mesh.update()
        after = [obj.matrix_world @ v.co for v in mesh.vertices]
        assert all((p - before[i] - (move if i in near else Vector())).length < 2e-6 for i, p in enumerate(after))
        receipt["meshes"][part] = [len(near), len(before)]
        if part == "lamp_base":
            foot = [after[i] for i in near if abs(after[i].z - 1.078) < 1e-5]
            assert len(foot) >= 18
            for p in foot:
                hit, normal, _, _ = top.ray_cast(p + Vector((0, 0, 0.01)), Vector((0, 0, -1)), 0.02)
                assert hit and abs(hit.z - p.z) < 1e-5 and normal.z > 0.99, (hit, p, normal)
            receipt["supported"] = len(foot)
    if "bakedLighting" in table:
        del table["bakedLighting"]
    bpy.context.view_layer.update()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True, relative_remap=False)
    print(json.dumps(receipt))


if __name__ == "__main__":
    main(Path(sys.argv[-1]).resolve())
