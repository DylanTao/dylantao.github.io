"""Check the proposed exception against the delivered sandstone mesh and inlet."""

from pathlib import Path
import json, struct

root = Path("assets/models/home")
well = json.loads((root / "manifest.json").read_bytes())["lightWell"]
with (root / "detail-entry-art.glb").open("rb") as f:
    magic, version, total, size, kind = struct.unpack("<4sIIII", f.read(20))
    assert magic == b"glTF" and version == 2 and kind == 0x4E4F534A
    g = json.loads(f.read(size))
results = []
for i, node in enumerate(g["nodes"]):
    if "mesh" not in node:
        continue
    for face in g["meshes"][node["mesh"]]["primitives"]:
        mat = g["materials"][face["material"]]
        if mat["name"] != "Entry garden · sandstone":
            continue
        assert i in g["scenes"][g.get("scene", 0)]["nodes"]
        assert set(node).isdisjoint(
            {"matrix", "rotation", "translation", "scale", "skin"}
        )
        assert "targets" not in face and "animations" not in g
        pos = g["accessors"][face["attributes"]["POSITION"]]
        results.append(pos["min"][1])
assert results and min(results) > well["aperture"][1]
print(
    "Bottom of entry sandstone, bath aperture, separation (metres):",
    min(results),
    well["aperture"][1],
    min(results) - well["aperture"][1],
)
