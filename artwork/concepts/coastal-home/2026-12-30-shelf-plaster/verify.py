"""Verify the counts and buffer identities. Full score.py checks need the raw captures."""
from pathlib import Path
import json

root = Path(__file__).parent
def load(relative):
    return json.loads((root / relative).read_text(encoding="utf-8"))

for part, draws, samples, pixels in [
    ("lime", 17, 836327, 208134),
    ("books", 24, 839712, 209122),
    ("sediment", 27, 906347, 226397),
]:
    data = load(f"{part}/lime.json")
    result = data["checks"]
    assert data["slots"] == 640 * 360 * 4 and data["partial_coverage"] == 0
    assert len(data["materials"]) == draws
    assert sum(m["n"] for m in data["materials"].values()) == samples
    assert result["raw"]["n"] == result["stored"]["n"] == samples
    assert result["lit"]["n"] == result["dark"]["n"] == pixels
    for m in [*data["materials"].values(), *result.values()]:
        assert m["failed"] == 0 and m["peak"] <= 1 / 1024
    for a, b in (("identity","check"),("coverage","again"),("lit","repeat"),("dark","restore")):
        assert data["output"][f"shader-{a}.bin"] == data["output"][f"shader-{b}.bin"]

control = load("sediment/reversed.json")
orientation = load("sediment/direction.json")
for version,record in [("original", data), ("swapped",control)]:
    assert orientation[version]["sha256"] == record["output"]["shader-samples.bin"]
    assert all(r["peak"] == record["materials"][group]["peak"] for r,group in zip(orientation[version]["scores"],["arrival","foundation","bluff"],strict=True))
assert orientation["changed"] == 142
assert max(item["widthBound"] for item in load("sediment/proof.json")) < 0.025
print("All 27 draws and both orientations agree with the archived evidence.")
