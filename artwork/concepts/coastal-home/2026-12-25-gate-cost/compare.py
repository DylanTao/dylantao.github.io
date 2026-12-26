"""Compare the same poses at full resolution with the three draw policies."""
from pathlib import Path
from statistics import mean, median
import json

ROOT = Path(".jekyll-cache/visual-qa/gate-cost")


def capture(name):
    doc = json.loads((ROOT / (name + ".json")).read_text())
    assert not doc["errors"], doc["errors"]
    return doc


def moving(view):
    # Repeat each policy four times per pose. Allow the first four drawn
    # frames of each block for the GPU queue and camera to settle.
    blocks = view["trials"]
    assert len(blocks) == 12
    assert all(t["eye"] == blocks[0]["eye"] for t in blocks)
    for t in blocks:
        mirror = t["mirror"]
        assert [mirror["width"], mirror["height"]] == t["requested"]
        assert len(t["samples"]) == 20
    summary = {}
    for code in "ABC":
        rows = [s for t in blocks if t["code"] == code for s in t["samples"][4:]]
        assert len(rows) == 64
        assert all(s["pixels"] == [1440, 900] and s["tier"] == "standard" and not s["programPending"] for s in rows)
        assert all(s["stats"]["hidden"] > 0 if code != "A" else s["stats"]["hidden"] == 0 for s in rows)
        assert not any(s["stats"]["extended"] for s in rows if code != "C")
        assert all(s["interval"] > 0 for s in rows)
        summary[code] = dict(
            frames=len(rows), extended=sum(s["stats"]["extended"] for s in rows),
            medianHidden=median(s["stats"]["hidden"] for s in rows),
            medianDraws=median(s["calls"] for s in rows),
            medianSubmitMs=median(s["submit"] for s in rows),
            medianIntervalMs=median(s["interval"] for s in rows),
            meanIntervalMs=round(mean(s["interval"] for s in rows), 2),
            p95IntervalMs=sorted(s["interval"] for s in rows)[int(len(rows) * .95)],
        )
    return dict(place=view["place"], mirror=blocks[0]["mirror"], summary=summary, shadows=view["verify"])


def still(view):
    rows = view["rows"]
    assert [row["on"] for row in rows] == [False, True, True, False]
    assert all(row["position"] == rows[0]["position"] and row["dir"] == rows[0]["dir"] for row in rows)
    assert max(d["peak"] for d in view["deltas"]) <= 1, view["place"]
    return dict(place=view["place"], pixels=rows[0]["pixels"], eye=rows[0]["position"],
                calls=[r["calls"] for r in rows], hidden=rows[1]["stats"]["hidden"],
                differences=view["deltas"])


results = {}
for name in ("matched2", "matched3", "still-desktop", "still-phone"):
    raw = capture(name)
    check = still if name.startswith("still") else moving
    results[name] = dict(gpu=raw["gpu"], data=[check(view) for view in raw["data"]])

Path(__file__).with_name("results.json").write_text(json.dumps(results, indent=2) + "\n")
