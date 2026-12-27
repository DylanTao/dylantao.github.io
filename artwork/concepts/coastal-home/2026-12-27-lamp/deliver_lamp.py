"""Copy only the four baked fixtures from a verified unpacked shell export.

Run against the tree before installation, passing the directory containing
packs/ (the result of pack_coastal_streamed_models.pack_shell). Keep every
unrelated stream, especially the retained mainland, byte-for-byte intact.
"""
import json
from pathlib import Path
import struct
import sys

sys.path.insert(0, "bin")
from pack_coastal_streamed_models import read_glb

BASE = Path("assets/models/home")
PARTS = {"home-shell.glb": ["lamp_base"], "detail-listening-bar.glb": ["parchment", "lamp_cap", "bar_top"]}


def keep_fixture(folder, filename, parts):
    old, original = read_glb(BASE / filename)
    new, target = read_glb(folder / "packs" / filename)
    for field in ("nodes", "materials", "meshes", "textures", "images"):
        assert old.get(field) == new.get(field), field
    moved = set()
    attributes = set()
    for part in parts:
        mesh, = [m for m in new["meshes"] if m["name"].startswith("core_speakeasy_" + part + "__")]
        primitive, = mesh["primitives"]
        index = primitive["extensions"]["KHR_draco_mesh_compression"]["bufferView"]
        assert index not in moved
        moved.add(index)
        attributes.add(primitive["attributes"]["POSITION"])
    assert len(old["accessors"]) == len(new["accessors"])
    for i, (a, b) in enumerate(zip(old["accessors"], new["accessors"])):
        if a != b:
            assert i in attributes and a | {"max": b["max"]} == b
            old["accessors"][i] = b
    data = bytearray()
    assert len(old["bufferViews"]) == len(new["bufferViews"])
    for i, view in enumerate(old["bufferViews"]):
        buf, src = (target, new["bufferViews"][i]) if i in moved else (original, view)
        data.extend(b"\x00" * (-len(data) % 4))
        offset = src.get("byteOffset", 0)
        view.update(byteOffset=len(data), byteLength=src["byteLength"])
        data.extend(buf[offset:offset + view["byteLength"]])
    data.extend(b"\x00" * (-len(data) % 4))
    old["buffers"][0]["byteLength"] = len(data)
    meta = json.dumps(old, ensure_ascii=False, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    header = struct.pack("<4sIIII", b"glTF", 2, 28 + len(meta) + len(data), len(meta), 0x4E4F534A)
    dest = folder / filename
    dest.write_bytes(header + meta + struct.pack("<II", len(data), 0x004E4942) + data)
    assert abs(dest.stat().st_size - (BASE / filename).stat().st_size) < 1024
    print(filename, sorted(moved), dest.stat().st_size - (BASE / filename).stat().st_size)


if __name__ == "__main__":
    for name, names in PARTS.items():
        keep_fixture(Path(sys.argv[1]), name, names)
