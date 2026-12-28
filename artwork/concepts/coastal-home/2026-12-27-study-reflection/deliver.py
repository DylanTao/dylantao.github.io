"""Fit the board and reading light while preserving the library's streamed partitions."""

import json
import struct
import sys
from pathlib import Path

sys.path.insert(0, "bin")
from pack_coastal_streamed_models import read_glb

PARTS = {
    "room-library.glb": ["library_refined_hearth__brushed brass"],
    "room-study.glb": ["study__pale oak", "study__sketch paper", "study__cork board"],
}
DRACO = "KHR_draco_mesh_compression"


def fixture(doc, name):
    (obj,) = (n for n in doc["nodes"] if n["name"] == name)
    (primitive,) = doc["meshes"][obj["mesh"]]["primitives"]
    return obj, primitive


def deliver(folder, filename, names):
    base = Path("assets/models/home") / filename
    old, original = read_glb(base)
    new, target = read_glb(folder / "raw" / filename)
    replacements = {}
    for name in names:
        a, left = fixture(old, name)
        b, right = fixture(new, name)
        assert a | {"mesh": b["mesh"]} == b
        assert old["materials"][left["material"]]["name"] == new["materials"][right["material"]]["name"]
        old_ext = left["extensions"][DRACO]
        ext = right["extensions"][DRACO]
        if name == "study__sketch paper":
            assert set(right["attributes"]) == set(left["attributes"]) | {"TEXCOORD_0"}
            assert all(not old.get(k) for k in ("textures", "images", "samplers"))
            left["attributes"]["TEXCOORD_0"] = len(old["accessors"])
            old["accessors"].append(new["accessors"][right["attributes"]["TEXCOORD_0"]])
            old_ext["attributes"] = ext["attributes"]
            old["materials"][left["material"]]["pbrMetallicRoughness"]["baseColorTexture"] = {"index": 0}
            old["textures"] = [{"source": 0}]
            old["images"] = [
                {
                    "name": "Six house studies",
                    "bufferView": len(old["bufferViews"]),
                    "mimeType": "image/png",
                }
            ]
        assert old_ext["attributes"] == ext["attributes"]
        replacements[old_ext["bufferView"]] = ext["bufferView"]
        for key in [*left["attributes"], "indices"]:
            i = left["indices"] if key == "indices" else left["attributes"][key]
            j = right["indices"] if key == "indices" else right["attributes"][key]
            src = new["accessors"][j]
            assert "bufferView" not in src
            assert all(src[k] == old["accessors"][i][k] for k in ["componentType", "type"])
            old["accessors"][i] = src
    data = bytearray()
    for index, view in enumerate(old["bufferViews"]):
        buf, src = (
            (target, new["bufferViews"][replacements[index]])
            if index in replacements
            else (original, view)
        )
        offset = src.get("byteOffset", 0)
        data.extend(b"\x00" * (-len(data) % 4))
        view.update(byteOffset=len(data), byteLength=src["byteLength"])
        data.extend(buf[offset : offset + view["byteLength"]])
    data.extend(b"\x00" * (-len(data) % 4))
    if "study__sketch paper" in names:
        ink = (folder.parent / "studies.png").read_bytes()
        old["bufferViews"].append({"buffer": 0, "byteOffset": len(data), "byteLength": len(ink)})
        data.extend(ink)
        data.extend(b"\x00" * (-len(data) % 4))
    old["buffers"][0]["byteLength"] = len(data)
    meta = json.dumps(old, ensure_ascii=False, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    header = struct.pack("<4sIIII", b"glTF", 2, 28 + len(meta) + len(data), len(meta), 0x4E4F534A)
    dest = folder / filename
    dest.write_bytes(header + meta + struct.pack("<II", len(data), 0x004E4942) + data)
    print("Delta bytes", dest.stat().st_size - base.stat().st_size)


if __name__ == "__main__":
    for filename, names in PARTS.items():
        deliver(Path(sys.argv[1]), filename, names)
