"""Recheck the four inputs to the December 27 study, from the site root."""
import json
import struct
import subprocess
from pathlib import Path

reference = "f5b6d7c2d"
site = Path("assets/models/home")
study = Path("artwork/concepts/coastal-home/2026-12-27-far-flight")
inputs = [
    ("coast.glb", "coast_continuous_cliff_foundation", 2),
    ("home-shell.glb", "core_carved_mainland.002", 2),
    ("detail-entry-art.glb", "core_entry_landscape_leaf", 0),
    ("detail-entry-art.glb", "core_entry_landscape_leaf_light", 0),
]


def read_blob(path):
    return subprocess.check_output(["git", "show", f"{reference}:{path.as_posix()}"])


def unpack(blob, name, index):
    end = 20 + struct.unpack_from("<I", blob, 12)[0]
    model = json.loads(blob[20:end])
    if name.startswith("core_entry_landscape_leaf"):
        (mesh_id,) = [node["mesh"] for node in model["nodes"] if node.get("name") == name]
    else:
        (mesh_id,) = [i for i, mesh in enumerate(model["meshes"]) if mesh.get("name") == name]
    primitive = model["meshes"][mesh_id]["primitives"][index]
    draco = primitive["extensions"]["KHR_draco_mesh_compression"]
    view = model["bufferViews"][draco["bufferView"]]
    start = end + 8 + view.get("byteOffset", 0)
    data = blob[start:start + view["byteLength"]]
    assert len(data) == view["byteLength"] and data.startswith(b"DRACO")
    instances = []
    for i, node in enumerate(model["nodes"]):
        if node.get("mesh") != mesh_id:
            continue
        transforms = []
        while i is not None:
            transforms.append({k: model["nodes"][i].get(k) for k in ("matrix", "translation", "rotation", "scale")})
            i = next((j for j, parent in enumerate(model["nodes"]) if i in parent.get("children", [])), None)
        instances.append(transforms)
    assert instances
    return data, draco["attributes"], model["accessors"][primitive["indices"]]["count"], instances


for file, name, index in inputs:
    path = site / file
    current = unpack(path.read_bytes(), name, index)
    assert current == unpack(read_blob(path), name, index), name
    print(name, index, len(current[0]), "compressed bytes,", current[2] // 3, "source triangles, unchanged")

indices = Path("assets/js/home-scene/static-triangle-index.mjs")
assert indices.read_text(encoding="utf8") == read_blob(indices).decode("utf8")
rows = json.loads((study / "rows.json").read_text(encoding="utf8"))
print(sum(c["n"] for c in rows["cost"]), "archived intervals")
for turn in rows["turns"]:
    assert turn["noise"][1] == 0
    print(turn["key"], *turn["delta"][:3])
for sample in rows["cost"]:
    print(sample["view"], sample["variant"], sample["median"], sample["p95"])
