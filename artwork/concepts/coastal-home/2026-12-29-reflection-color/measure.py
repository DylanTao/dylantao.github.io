"""Summarize linked inputs and color omissions without retaining any shader sources."""

from pathlib import Path
import csv
import json
import os
import numpy as np

root = Path(os.environ["WORK"])
layouts, stats, records = {}, [], []
for camera, views in (("approach", [0, 2, 7]), ("crossing", [0, 16])):
    folder = root / camera / "captures"
    for view in views:
        key = camera + str(view)
        raw = json.loads((folder / f"{view}.json").read_text(encoding="utf-8"))
        assert raw["w"] == raw["h"] == 384
        ref = (folder / f"{view}-first.hdr").read_bytes()
        assert (
            ref
            == (folder / f"{view}-repeat.hdr").read_bytes()
            == (folder / f"{view}.hdr").read_bytes()
        )
        base = np.frombuffer(ref, "<f2").reshape(-1, 4).astype(float)
        assert np.isfinite(base).all()
        for kind in sorted(set(d["kind"] for d in raw["draws"])):
            rows = [d for d in raw["draws"] if d["kind"] == kind]
            programs = sorted(set(d["id"] for d in rows))
            if kind in (
                "rock",
                "dome",
                "ceiling",
                "carvea",
                "carveb",
                "basea",
                "baseb",
                "basec",
            ):
                for i in programs:
                    p = raw["programs"][i]
                    assert p["id"] == i
                    paths = sorted(set(d["label"] for d in rows if d["id"] == i))
                    layout = {
                        field: {a["name"]: [a["type"], a["size"]] for a in p[field]}
                        for field in ("attributes", "uniforms")
                    }
                    index = layouts.setdefault(
                        json.dumps(layout, sort_keys=True), len(layouts)
                    )
                    records.append([key, kind, i, index, paths])
            b = (
                np.fromfile(folder / f"{view}-{kind}.hdr", "<f2")
                .reshape(-1, 4)
                .astype(float)
            )
            assert np.isfinite(b).all()
            delta = np.abs(b[:, :3] - base[:, :3])
            stats.append(
                [
                    key,
                    kind,
                    sum(d["dc"] for d in rows),
                    sum(d["dt"] for d in rows),
                    len(programs),
                    np.any(delta, axis=1).sum(),
                    round(delta.max(), 6),
                    round(delta.mean(), 8),
                ]
            )
with (root / "mirror.csv").open("w", newline="") as f:
    table = csv.writer(f, lineterminator="\n")
    table.writerow(
        ["camera", "family", "calls", "triangles", "programs", "any", "peak", "mae"]
    )
    table.writerows(stats)
schema = [json.loads(item) for item in layouts]
with (root / "inputs.json").open("w") as f:
    json.dump({"records": records, "layouts": schema}, f, indent=2)
    f.write("\n")
for i, p in enumerate(schema):
    print(
        i,
        len(p["attributes"]),
        len(p["uniforms"]),
        [
            k
            for k, v in p["uniforms"].items()
            if v[0] in (35678, 35680, 35682, 36289, 36292)
        ],
    )
print(records[:4])
