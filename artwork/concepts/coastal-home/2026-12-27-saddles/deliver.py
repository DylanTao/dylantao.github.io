"""Transfer a Blender material without re-encoding any geometry or light attributes."""
from pathlib import Path
import json
import struct
import sys

sys.path.insert(0, "bin")
from pack_coastal_streamed_models import read_glb


def deliver(folder):
    filename = "detail-listening-bar.glb"
    current = Path("assets/models/home") / filename
    dest = folder / filename
    if dest.exists():
        raise FileExistsError(dest)
    model, body = read_glb(current)
    swatch, payload = read_glb(folder / "hide.glb")
    material, = swatch["materials"]
    texture, = swatch["textures"]
    image, = swatch["images"]
    sampler, = swatch["samplers"]
    assert material["name"] == "bar oiled saddle hide"
    assert image["mimeType"] == "image/png"
    owners = {n["name"] for n in swatch["nodes"] if "mesh" in n}
    assert len(owners) == 2
    for part in ("saddle_seats", "loggia_saddle_backs"):
        name, = [n for n in owners if n.startswith(f"core_speakeasy_{part}__")]
        node, = [n for n in model["nodes"] if n["name"] == name]
        prim, = model["meshes"][node["mesh"]]["primitives"]
        assert model["materials"][prim["material"]]["name"] == "listening room cordovan leather"
        assert "TEXCOORD_0" in prim["attributes"]
        prim["material"] = len(model["materials"])
    view = swatch["bufferViews"][image["bufferView"]]
    start = view.get("byteOffset", 0)
    grain = payload[start:start + view["byteLength"]]
    assert grain.startswith(b"\x89PNG") and len(grain) < 16384
    material["pbrMetallicRoughness"]["baseColorTexture"]["index"] = len(model["textures"])
    texture.update(source=len(model["images"]), sampler=model["samplers"].index(sampler))
    image["bufferView"] = len(model["bufferViews"])
    model["materials"].append(material)
    model["textures"].append(texture)
    model["images"].append(image)
    model["bufferViews"].append({"buffer": 0, "byteLength": len(grain), "byteOffset": len(body)})
    data = body + grain + bytes(-len(grain) % 4)
    model["buffers"][0]["byteLength"] = len(data)
    meta = json.dumps(model, ensure_ascii=False, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    header = struct.pack("<4sIIII", b"glTF", 2, 28 + len(meta) + len(data), len(meta), 0x4E4F534A)
    dest.write_bytes(header + meta + struct.pack("<II", len(data), 0x004E4942) + data)
    check, result = read_glb(dest)
    assert result.startswith(body) and check == model
    print(sorted(owners), "preserved", len(body), "binary bytes, total growth", dest.stat().st_size - current.stat().st_size)


if __name__ == "__main__":
    deliver(Path(sys.argv[1]))
