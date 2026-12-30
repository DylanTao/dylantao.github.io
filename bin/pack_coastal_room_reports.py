"""Omit duplicated Blender construction reports from delivered room GLBs.

Run after optimize_coastal_exports.py and pack_coastal_streamed_models.py,
before signing the static light cache. The exported home-shell.glb retains
the reports unchanged. Run without --write for a dry run.
"""
import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path
import struct


# The lounge and upper library also have independent model-contact receipts.
# Leave them unchanged until their next geometry review.
ROOMS = ("study", "kitchen", "gym", "onsen", "sleep", "library", "bath-living", "bath-bedroom")
REPORTS = (
    "estateFirebenchLayoutReport",
    "estateTerraceCutReport",
    "bathroomWingCutReport",
    "estateOutdoorRetirementReport",
    "estateGardenClearingReport",
    "estatePortalRetirementReport",
)


def read_glb(data):
    magic, version, length, n, tag = struct.unpack_from("<4sIII4s", data)
    if (magic, version, length, tag) != (b"glTF", 2, len(data), b"JSON") or n % 4:
        raise ValueError("Expected a GLB 2.0 JSON chunk")
    tail = data[20 + n:]
    size, tag = struct.unpack_from("<I4s", tail)
    if tag != b"BIN\0" or size + 8 != len(tail) or size % 4:
        raise ValueError("Expected a single GLB binary chunk")
    return json.loads(data[20:20 + n]), tail


def build_glb(doc, tail):
    text = json.dumps(doc, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    text += b" " * (-len(text) % 4)
    return struct.pack("<4sIII4s", b"glTF", 2, 20 + len(text) + len(tail), len(text), b"JSON") + text + tail


def scene_extras(doc):
    if len(doc["scenes"]) != 1:
        raise ValueError("The room packer expects a single scene")
    return doc["scenes"][0].get("extras", {})


def pack(data, canonical):
    doc, tail = read_glb(data)
    extras = scene_extras(doc)
    # Compare the complete, opaque report strings. A future room-local
    # report or updated Blender source must keep its independent record.
    removed = {
        key: index for index, (key, value) in enumerate(extras.items())
        if key in REPORTS and isinstance(value, str) and canonical.get(key) == value
    }
    if not removed:
        return data, {}
    for key in removed:
        del extras[key]
    packed = build_glb(doc, tail)
    restored, actual_tail = read_glb(packed)
    entries = list(scene_extras(restored).items())
    for key, index in removed.items():
        entries.insert(index, (key, canonical[key]))
    restored["scenes"][0]["extras"] = dict(entries)
    if actual_tail != tail or build_glb(restored, actual_tail) != data:
        raise ValueError("Room export no longer round-trips byte for byte")
    return packed, removed


def prepare(models):
    shell = (models / "home-shell.glb").read_bytes()
    master = scene_extras(read_glb(shell)[0])
    entries = []
    for room in ROOMS:
        path = models / f"room-{room}.glb"
        data = path.read_bytes()
        packed, removed = pack(data, master)
        if removed:
            entries.append((path, data, packed, removed))
    return entries


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", type=Path, default=Path(__file__).resolve().parents[1] / "assets/models/home")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--write", action="store_true", help="replace only verified duplicate-bearing room files")
    mode.add_argument("--check", action="store_true", help="fail if any room still duplicates a canonical report")
    args = parser.parse_args()
    entries = prepare(args.models)
    proof = {}
    for path, data, packed, removed in entries:
        proof[path.name] = {
            "before": sha256(data).hexdigest(),
            "after": sha256(packed).hexdigest(),
            "binaryChunk": sha256(read_glb(data)[1]).hexdigest(),
            "originalKeyOffsets": removed,
            "savedBytes": len(data) - len(packed),
            "savedGzip6": len(gzip.compress(data, 6)) - len(gzip.compress(packed, 6)),
        }
    if args.write:
        for path, _, packed, _ in entries:
            path.write_bytes(packed)
    print(json.dumps({"rooms": proof, "savedGzip6": sum(r["savedGzip6"] for r in proof.values())}, indent=2))
    if args.check and entries:
        raise SystemExit("Repack duplicate room reports before rebuilding static lighting")


if __name__ == "__main__":
    main()
