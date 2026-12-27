"""Apply the stool finish on a copy. Export only its two owners for the material receipt."""
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path("bin").resolve()))
from coastal_listening_finishes import finish_saddles, SADDLE_HIDE


def apply(folder):
    dest = folder / "house.blend"
    if dest.exists() or not folder.is_dir():
        raise ValueError("Choose a fresh working directory")
    scene = bpy.context.scene
    before = {o.name: tuple(m.name for m in o.data.materials) for o in scene.objects if o.type == "MESH"}
    seats = finish_saddles(scene)
    changed = {o.name for o in scene.objects if o.type == "MESH" and before[o.name] != tuple(m.name for m in o.data.materials)}
    assert changed == {o.name for o in seats}
    print("Reupholstered", sorted(changed))
    assert bpy.data.materials[SADDLE_HIDE].users == 2
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True, relative_remap=False)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in seats:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(folder / "hide.glb"), export_format="GLB", use_selection=True, export_extras=True)


if __name__ == "__main__":
    apply(Path(sys.argv[-1]).resolve())
