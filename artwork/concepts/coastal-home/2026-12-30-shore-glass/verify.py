"""Report full-colour and depth gate separately from the causal probes."""

import csv, json, sys
from pathlib import Path

root = Path(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else Path(__file__).parent
capture = json.loads((root / "frames.json").read_text())
assert not capture["errors"] and len(capture["data"]) == 2
with (root / "samples.csv").open(newline="") as f:
    data = {(int(r["view"]), r["test"]): r for r in csv.DictReader(f)}


def count(i, k, col="over_1_1024"):
    return int(data[i, k][col])


issues = []
for i, view in enumerate(capture["data"]):
    assert view["gpu"] == "nvidia"
    assert view["extent"] == {"main": [640, 360, 0], "transmission": [640, 360, 4]}
    assert len(view["deliveries"]) == 4 + 2 * len(view["objects"])
    for draw in view["deliveries"].values():
        assert draw == {"main": 1, "transmission": 1}
    for key in (
        "native_depth",
        "water_mask",
        "repeat",
        "both_depth",
        "return_depth",
        "after_depth",
        "restored_depth",
        "noDirect_depth",
        "noRefracted_depth",
        "wait",
        "restore",
    ):
        if count(i, key, "different"):
            issues.append((i, key, count(i, key, "different")))
    for key in ("through", "through_after", "sheet", "exposed", "through_above_water"):
        if count(i, key) or float(data[i, key]["peak"]) > 1 / 1024:
            issues.append((i, key, count(i, key)))
    assert count(i, "noDirect") > 75000
    assert count(i, "noDirect_outside", "different") == 0
    n = count(i, "noRefracted_outside", "different")
    drops = [o["material"] for j, o in enumerate(view["objects"]) if count(i, "omit" + str(j), "different") < n]
    if i == 0:
        assert count(i, "local") > 0 and n > 0 and drops
    print("View", i, "off-water responses", n, "omissions that reduce them", drops)
print("Combined 1/1024 colour, exact depth and repeat gates", issues or "passed")
if issues and "--strict" in sys.argv:
    raise SystemExit(1)
