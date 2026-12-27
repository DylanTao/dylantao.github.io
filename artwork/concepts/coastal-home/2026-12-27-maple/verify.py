"""Blender check on the original and refitted coastal-home.blend, from the project root."""
import json
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path("bin").resolve()))
from fit_coastal_tea_planting_stone import bounds, islands, support_at
from fit_coastal_tea_fern import PREFIX, GROWTH


def points(obj):
    return [obj.matrix_world @ v.co for v in obj.data.vertices]


def tree(obj):
    return BVHTree.FromPolygons(points(obj), [p.vertices[:] for p in obj.data.polygons])


def audit(scene):
    gravel = scene.objects[PREFIX + "honed travertine"]
    plants = [scene.objects[PREFIX + kind] for kind in GROWTH]
    indices = {plant: tree(plant) for plant in plants}
    lo, hi = bounds([p for plant in plants for p in points(plant)])
    contacts = {}
    for other in scene.objects:
        if other.type != "MESH" or other in indices:
            continue
        start, end = bounds([other.matrix_world @ Vector(c) for c in other.bound_box])
        if any(a > b or c < d for a, b, c, d in zip(start, hi, end, lo)):
            continue
        index = tree(other)
        for plant in plants:
            hits = indices[plant].overlap(index)
            if hits:
                contacts.setdefault(plant.name, {})[other.name] = len(hits)
    print("PAIRS", sum(map(len, contacts.values())), json.dumps(contacts, sort_keys=True))
    if "--baseline" in sys.argv:
        return
    assert not contacts
    for plant in plants:
        vertices = points(plant)
        offsets = []
        for part in islands(plant.data):
            root = min((vertices[i] for i in part), key=lambda p: p.z)
            offsets.append(root.z - support_at(gravel, root.x, root.y))
        print("ROOTS", plant.name, len(offsets), min(offsets), max(offsets))
        assert all(abs(offset) <= 0.002 for offset in offsets)


if __name__ == "__main__":
    audit(bpy.context.scene)
