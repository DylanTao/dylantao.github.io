"""Check the return against the outward walk and the roof-light margins."""

import csv
import sys
from pathlib import Path

folder = Path(__file__).parent
csv_path = Path(sys.argv[1]) if sys.argv[1:] else folder / "return.csv"
with csv_path.open() as f:
    rows = list(csv.DictReader(f))
with Path(
    "artwork/concepts/coastal-home/2026-12-29-sightlines/clear-sides.csv"
).open() as f:
    outward = {(int(r["frame"]), float(r["x"])): r for r in csv.DictReader(f)}
assert len(rows) == len({(r["minute"], r["seconds"], r["side_m"]) for r in rows}) == 120
assert {r["side_m"] for r in rows} == {"-0.4", "0", "0.4"}
matches = 0
for r in rows:
    assert not any(int(r[k]) for k in ("study", "bedroom", "gym"))
    assert int(r["unblocked"]) > 5000
    assert bool(float(r["max_mm"])) == (int(r["minute"]) >= 0)
    if (
        int(r["minute"]) == -1
        and float(r["side_m"])
        and float(r["station"]).is_integer()
    ):
        key = (int(r["station"]), round(float(r["side_m"]) + 0.2, 2))
        ref = outward[key]
        assert r["unblocked"] == ref["unblocked_reference"]
        assert all(r[k] == ref[k] for k in ("full", "blade", "changed"))
        matches += 1
assert matches == 6
for i in [17, 16.5, 16, 15.75, 15.5, 15.25, 15, 14.5]:
    group = [r for r in rows if float(r["station"]) == i]
    assert len(group) == 15
    for k in ("full", "blade", "changed"):
        assert all((int(r[k]) == 0) == (i >= 16) for r in group)
    changes = [int(r["changed"]) for r in group]
    print(i, min(changes), max(changes))
print(
    f"{matches} matching side views, {len(rows)} views checked, up to {max(float(r['max_mm']) for r in rows)} mm of movement."
)
