"""Retain the phase order, measured samples, first controls and cadence."""

from pathlib import Path
import csv
import json
import sys
import math
from statistics import median


def save_table(path, rows):
    keys = list(dict.fromkeys(k for row in rows for k in row))
    with path.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=keys, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def summarise(values):
    return median(values), sorted(values)[math.ceil(len(values) * 0.95) - 1]


def pack(root):
    report = json.loads((root / "report.json").read_text())
    assert not report["errors"]
    all_rows = []
    all_checks = []
    for r in report["results"]:
        order = r["order"]
        assert not r["disjoint"] and r["eye"] == report["eye"]
        for i, d in enumerate(r.pop("rows")):
            all_rows.append({"order": order, "frame": i, **d})
        for i, d in enumerate(r.pop("checks")):
            item = {"order": order, "control": i, "arm": d["arm"]}
            for name in ("canvas", "hdr", "depth"):
                for k, v in d[name].items():
                    item[f"{name}_{k}"] = v
            all_checks.append(item)
    save_table(root / "timing.csv", all_rows)
    save_table(root / "checks.csv", all_checks)
    (root / "inputs.json").write_text(json.dumps(report, indent=2) + "\n")


root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
if len(sys.argv) > 1:
    pack(root)
records = json.loads((root / "inputs.json").read_text())
assert len(records["results"]) == 3 and not records["errors"]
assert all(r["eye"] == records["eye"] and not r["disjoint"] for r in records["results"])
with (root / "timing.csv").open(newline="") as f:
    timings = list(csv.DictReader(f))
with (root / "checks.csv").open(newline="") as f:
    controls = list(csv.DictReader(f))
assert len(timings) == 192 and len(controls) == 8
posted = []
for order in ("ABBA", "BAAB", "live"):
    rows = [r for r in timings if r["order"] == order and r["scenario"] == "sample"]
    if order == "live":
        assert len(rows) == 64
        assert all(r["timed"] == "True" and r["result"] in ("reused", "drawn") for r in rows)
        holds = sum(r["result"] == "reused" for r in rows)
        print(
            "Moving interval median, p95 (ms)",
            summarise([float(r["interval"]) for r in rows]),
            "reuses",
            holds,
            len(rows),
        )
        continue
    assert len(rows) == 48 and "".join(r["arm"] for r in rows) == order * 12
    assert all(r["timed"] == "False" and r["same"] == "True" for r in rows)
    values = {}
    for arm, result in [("A", "drawn"), ("B", "held")]:
        arm_rows = [r for r in rows if r["arm"] == arm]
        assert all(r["result"] == result and (int(r["mirrorCalls"]) > 0) == (arm == "A") for r in arm_rows)
        metrics = {k: summarise([float(r[k]) for r in arm_rows]) for k in ("ms", "gpu", "calls", "mirrorCalls")}
        print(order, arm, metrics)
        values[arm] = metrics["ms"]
    a, b = values["A"], values["B"]
    passes = a[0] - b[0] >= max(1, 0.05 * a[0]) and b[1] <= a[1]
    image = [r for r in controls if r["order"] == order]
    assert "".join(r["arm"] for r in image) == "ABBA"
    assert all(int(r["depth_changed"]) == 0 for r in image)
    same = all(int(r["canvas_peak"]) <= 2 for r in image)
    print(order, "time", passes, "colour", same)
    posted.append(passes and same)
print("Both orders passed" if all(posted) else "Stop at this resolution")
