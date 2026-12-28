import csv
import json
import os
import sys
from pathlib import Path
from statistics import median

base = Path(os.environ["OUT"])
drinks = [
    "berry",
    "iced",
    "matcha",
    "americano",
    "iced",
    "berry",
    "americano",
    "matcha",
    "iced",
    "berry",
    "matcha",
    "americano",
]
rows = []
for i, drink in enumerate(drinks):
    for trial in ("current", "new"):
        file = base / f"{trial}-{i}.json"
        if "--partial" in sys.argv and not all(
            (base / f"{arm}-{i}.json").exists() for arm in ["current", "new"]
        ):
            continue
        d = json.loads(file.read_bytes())
        v = d["row"]
        contact = next(t for t in d["times"] if t[3] > 0)
        assert v["duplicate"] == 0 and v["preparation"] < 0 and v["upload"] > 0 and "3080" in v["gpu"]
        air = d["times"][: next(j for j, t in enumerate(d["times"]) if t[3] > 0)]
        start = next(j for j, t in enumerate(air) if t[4] > 0)
        peak = max(range(len(air)), key=lambda j: air[j][1] + air[j][2])
        assert abs(sum(air[peak][1:3]) - v["before"]) < 0.001
        rows.append(
            {
                "peak_offset": peak - start,
                "width": 390 if i < 8 else 1440,
                "pair": i + 1,
                "drink": drink,
                "first": int((i % 2 == 0) == (trial == "current")),
                "stage": trial,
                "air": -v["preparation"],
                "peak": v["before"],
                "impact": v["land"],
                "solver": round(contact[12], 2),
                "draw": v["draw"],
                "mean": v["mean"],
                "p95": v["p95"],
            }
        )
with (base / "pairs.csv").open("w", newline="") as out:
    w = csv.DictWriter(out, fieldnames=list(rows[0]), lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
for width in [390, 1440]:
    groups = [
        [r for r in rows if r["width"] == width and r["stage"] == arm] for arm in ["current", "new"]
    ]
    if not all(groups):
        continue
    for name in ["air", "peak", "impact", "solver", "draw", "mean", "p95"]:
        a, b = [[row[name] for row in rows] for rows in groups]
        print(
            width,
            name,
            len(a),
            *[round(median(part), 3) for part in (a, b, [y - x for x, y in zip(a, b)])],
            sum(y < x for x, y in zip(a, b)),
        )
