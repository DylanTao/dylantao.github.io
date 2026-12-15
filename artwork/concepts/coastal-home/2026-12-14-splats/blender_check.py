"""Inspect the four exported fixtures in a fresh, headless Blender 5.3+ process.

Run with --background --factory-startup --python-exit-code 1 --python blender_check.py -- <ply-directory>.
No scene is saved. Pass only locally generated fixtures from this study.
"""

import json
from pathlib import Path
import sys

import bpy


def inspect_file(path, expected):
    before = {obj.as_pointer() for obj in bpy.data.objects}
    result = bpy.ops.wm.ply_import(
        filepath=str(path),
        forward_axis="Z",
        up_axis="NEGATIVE_Y",
        import_attributes=True,
        merge_verts=False,
    )
    created = [obj for obj in bpy.data.objects if obj.as_pointer() not in before]
    if "FINISHED" not in result or len(created) != 1 or created[0].type != "POINTCLOUD":
        raise RuntimeError(f"{path.name} did not import as one point cloud")
    data = created[0].data
    attrs = set(data.attributes.keys())
    missing = {"position", "scale", "rotation", "radiance:base"} - attrs
    count = len(data.attributes["position"].data)
    print(json.dumps({"fixture": path.name, "count": count, "type": data.type, "attributes": sorted(attrs)}))
    if count != expected or missing:
        raise RuntimeError(f"{path.name} expected {expected} splats, missing attributes {sorted(missing)}")
    if data.type != "GAUSSIAN_SPLAT":
        raise RuntimeError(f"{path.name} imported as {data.type} instead of GAUSSIAN_SPLAT")


if __name__ == "__main__":
    if not bpy.app.background or bpy.app.version < (5, 3, 0):
        raise RuntimeError("Run in a fresh Blender 5.3 or newer background process")
    folder = Path(sys.argv[sys.argv.index("--") + 1]).resolve(strict=True)
    print("Blender", bpy.app.version_string)
    for stem, expected in [("ellipsoid", 1), ("lantern", 8266), ("orb", 1470), ("lantern-and-orb", 9736)]:
        inspect_file(folder / (stem + ".ply"), expected)
    print("All four imports passed. Orientation, occlusion and colour still require a render.")
