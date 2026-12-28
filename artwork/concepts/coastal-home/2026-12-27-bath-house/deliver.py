"""Append only the baked, Draco-compressed bath parts to the streamed shell.
Run at repo root with the scratch build directory as the sole argument.
The existing installation labels, donor finishes and streamed partitions stay intact.
"""

import json
import re
import struct
import sys
from pathlib import Path
from textwrap import indent

sys.path.insert(0, "bin")
from pack_coastal_streamed_models import read_glb


def deliver(folder):
    base = Path("assets/models/home")
    filename = "home-shell.glb"
    old, original = read_glb(base / filename)
    new, target = read_glb(folder / "raw" / filename)
    data = bytearray(original)
    root = old["scenes"][old["scene"]]["nodes"]
    prefix = "core_ofuro_"
    assert not any(n["name"].startswith(prefix) for n in old["nodes"])

    def append(table, record):
        index = len(old[table])
        old[table].append(record)
        return index

    def accessor(key):
        record = new["accessors"][key]
        assert "bufferView" not in record
        return append("accessors", record)

    for node in new["nodes"]:
        if not node["name"].startswith(prefix):
            continue
        assert "children" not in node
        mesh = new["meshes"][node["mesh"]]
        (prim,) = mesh["primitives"]
        mat = new["materials"][prim["material"]]["name"]
        (prim["material"],) = [i for i, m in enumerate(old["materials"]) if m["name"] == mat]
        draco = prim["extensions"]["KHR_draco_mesh_compression"]
        src = new["bufferViews"][draco["bufferView"]]
        start = src.get("byteOffset", 0)
        data.extend(b"\x00" * (-len(data) % 4))
        draco["bufferView"] = append("bufferViews", dict(src, byteOffset=len(data)))
        data.extend(target[start : start + src["byteLength"]])
        prim["attributes"] = {k: accessor(i) for k, i in prim["attributes"].items()}
        prim["indices"] = accessor(prim["indices"])
        node["mesh"] = append("meshes", mesh)
        root.append(append("nodes", node))

    data.extend(b"\x00" * (-len(data) % 4))
    old["buffers"][0]["byteLength"] = len(data)
    meta = json.dumps(old, ensure_ascii=False, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    header = struct.pack("<4sIIII", b"glTF", 2, 28 + len(meta) + len(data), len(meta), 0x4E4F534A)
    dest = folder / filename
    dest.write_bytes(header + meta + struct.pack("<II", len(data), 0x004E4942) + data)
    source = (base / "manifest.json").read_text(encoding="utf8")
    manifest = json.loads(source)
    doors = json.loads((folder / "doors.json").read_bytes())
    for door in doors:
        assert all(any(n["name"] == name for n in old["nodes"]) for name in door["nodes"])
    manifest["estateDoors"].extend(doors)
    # Keep unrelated manifest sections (including the light-field descriptor) byte-stable.
    end = source.index("\n  ]", source.index('"estateDoors": ['))

    def pretty(door):
        body = json.dumps(door, ensure_ascii=False, indent=2)
        return indent(re.sub(r"\[[^\[\]{}]+\]", lambda m: json.dumps(json.loads(m[0])), body), "    ")

    result = source[:end] + ",\n" + ",\n".join(map(pretty, doors)) + source[end:]
    assert json.loads(result) == manifest
    (folder / "manifest.json").write_text(result, encoding="utf8", newline="\n")
    print(
        "Shell delta",
        dest.stat().st_size - (base / filename).stat().st_size,
        "Draco bytes",
        len(data) - len(original),
    )


if __name__ == "__main__":
    deliver(Path(sys.argv[1]))
