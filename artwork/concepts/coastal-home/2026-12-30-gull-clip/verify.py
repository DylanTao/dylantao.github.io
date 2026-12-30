from pathlib import Path
import json

root = Path(__file__).parent
load = lambda k: json.loads((root / k).read_text())
c = load("corrected.json")
s = load("result.json")
assert c["slots"] == 921600 and c["complete"] == 205592 and not c["residual"]
assert c["checks"]["raw"]["n"] == 827161 and len(c["materials"]) == 17
for group in ["checks", "materials"]:
    assert all(v["failed"] == 0 and v["peak"] <= 1 / 1024 for v in c[group].values())
h = c["output"]
for x, y in [("identity", "check"), ("dark", "restore"), ("lit", "repeat"), ("coverage", "again")]:
    assert h[f"shader-{x}.bin"] == h[f"shader-{y}.bin"]
assert sum(s["weights"].values()) == 2494 and s["weights"]["2"] == 224
assert [s[k]["vertices"] for k in ["selfGL", "bind", "skin", "local", "view", "clip"]] == [0, 0, 109, 82, 63, 61]
assert s["roundBoth"]["WGSL"]["vertices"] == s["fuseFirst"]["GL"]["vertices"] == 0
assert s["fuseSecond"]["GL"]["vertices"] == 101 and s["clip"]["six"] == 2
for name, distinct, mismatches in [("flight.json", 12, 648), ("spaced.json", 11, 655)]:
    series = load(name)
    rows = series["rows"]
    assert len(rows) == 12 and series["vertices"] == 2494
    assert len({row["palette"] for row in rows}) == len({row["clip"] for row in rows}) == distinct
    assert sum(row["original"]["different"] for row in rows) == mismatches
    assert all(row["corrected"] == {"different": 0, "peak": 0} for row in rows)

# Check the exact GPU sample data used by the separate glass comparison.
rear = root.parent / "2026-12-30-glass-rear"
actual = json.loads((rear / "corrected.json").read_bytes())
prior = json.loads((rear / "results.json").read_bytes())
assert actual["opaque_inputs"]["gull"] == h["shader-samples.bin"]
assert actual["opaque_inputs"]["gull"] != prior["opaque_inputs"]["gull"]
assert actual["fields"] == prior["fields"] and actual["signatures"] == prior["signatures"]
assert not actual["captures"]["opal"]["exact_failures"]
assert actual["captures"]["wide"]["exact_failures"] == {"full_both": 14, "full_return": 14}
for tag, state in actual["captures"].items():
    for suffix in ["on", "off"]:
        assert prior["captures"][tag]["misses"][suffix] == [201887]
        assert not state["misses"][suffix]
        for key, count in [("raw_frame", 230400), ("rear", 1926), ("front", 1718)]:
            check = state["tests"][key + "_" + suffix]
            assert check["n"] == count and not check["failed"] and check["peak"] <= 1 / 1024
    assert state["controls"]["no_back_faces"]["failed"] > 0 and state["controls"]["no_opaque_gull"]["failed"] > 0
print("Verified the saved joint, motion and glass reports, including the failed controls.")
