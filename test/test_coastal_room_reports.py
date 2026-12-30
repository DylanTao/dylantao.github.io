"""Keep room geometry and room-local metadata intact when trimming duplicate reports."""
import importlib.util
from pathlib import Path
import struct
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("packed_rooms", ROOT / "bin/pack_coastal_room_reports.py")
PACKER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PACKER)


class RoomReports(unittest.TestCase):
    def test_delivered_rooms_are_already_packed(self):
        self.assertEqual([path.name for path, *_ in PACKER.prepare(ROOT / "assets/models/home")], [])

    def test_preserve_binary_and_nonmatching_metadata(self):
        shared, local, changed = PACKER.REPORTS[:3]
        canonical = {shared: "same", local: "other", changed: 123, "runtime": "same"}
        tail = struct.pack("<I4s", 4, b"BIN\0") + b"\x00\x80\xff\x01"
        extras = {shared: "same", local: "keep", changed: 123, "runtime": "same"}
        before = PACKER.build_glb({"scenes": [{"extras": extras}]}, tail)
        packed, removed = PACKER.pack(before, canonical)
        self.assertEqual(removed, {shared: 0})
        doc, after = PACKER.read_glb(packed)
        self.assertEqual(after, tail)
        self.assertEqual(PACKER.scene_extras(doc), {local: "keep", changed: 123, "runtime": "same"})
        self.assertEqual(PACKER.pack(packed, canonical), (packed, {}))

    def test_unknown_layout_is_never_overwritten(self):
        multiple = PACKER.build_glb({"scenes": [{}, {}]}, struct.pack("<I4s", 0, b"BIN\0"))
        with self.assertRaises(ValueError):
            PACKER.pack(multiple, {})
        with self.assertRaises(ValueError):
            PACKER.pack(multiple[:-1], {})
