"""Check the five reflected depths, compare paired water frames and summarize the submitted commands."""

from pathlib import Path
import json
import os
import csv
from statistics import median

from PIL import Image, ImageChops
import numpy as np

base = Path(os.environ["OUT"])


def load(run):
    return {
        (v["folder"], v["i"], v["api"]): v
        for v in json.loads((base / run / "results.json").read_text())
    }


forward = load("forward")
reverse = load("reverse")
assert set(forward) == set(reverse) and len(forward) == 10
t = [
    "route",
    "frame",
    "api",
    "mirror_draws",
    "mirror_triangles",
    "wave_triangles",
    "packed_geometry_bytes",
    "first_ms",
    "median_ms",
    "p95_ms",
    "reverse_first_ms",
    "reverse_median_ms",
    "reverse_p95_ms",
    "water_samples",
    "covered",
    "changed",
    "above2",
    "max",
    "sky_depth_above2",
    "no_mirror_above2",
    "saved_vs_direct",
    "restored_x",
    "restored_y",
    "above2_after_one_texel",
    "max_after_one_texel",
]
rows = []
for key, a in forward.items():
    b = reverse[key]
    assert a["samples"] == b["samples"]
    s = a["samples"]
    total = lambda name, attr: sum(x[name][attr] for x in s)
    assert (
        len(s) == 4
        and total("savedVsDirect", "touched") == 0
        and total("liveVsDirect", "miss") == 0
    )
    assert total("noDepth", "over") > 10000 and total("noMirror", "over") > 10000
    extra = [""] * 4
    if key[1] == 0:
        c = load("isolate")[key]
        assert all(
            x["hash"] == y["hash"] and x["original"] == y["original"]
            for x, y in zip(s, c["samples"])
        )
        extra = [
            *c["largest"][:2],
            sum(x["oneRestored"]["over"] for x in c["samples"]),
            max(x["oneRestored"]["peak"] for x in c["samples"]),
        ]
    rows.append(
        [
            *key,
            a["draws"],
            a["triangles"],
            a["waves"],
            a["mirrorBytes"] + a["waveBytes"],
            round(a["first"], 3),
            a["warm"]["median"],
            a["warm"]["p95"],
            round(b["first"], 3),
            b["warm"]["median"],
            b["warm"]["p95"],
            len(s),
            total("liveVsDirect", "covered"),
            total("liveVsDirect", "touched"),
            total("liveVsDirect", "over"),
            max(x["liveVsDirect"]["peak"] for x in s),
            total("noDepth", "over"),
            total("noMirror", "over"),
            total("savedVsDirect", "touched"),
            *extra,
        ]
    )
with (base / "water.csv").open("w", newline="") as f:
    out = csv.writer(f, lineterminator="\n")
    out.writerow(t)
    out.writerows(rows)
for api in ("gl", "gpu"):
    data = [row for row in rows if row[2] == api]
    print(
        api,
        "covered, affected, above 2, positive controls",
        [sum(row[j] for row in data) for j in [14, 15, 16, 18, 19]],
        "peak",
        max(r[17] for r in data),
    )
    print(
        "first median",
        median(row[k] for row in data for k in [7, 10]),
        "warm median",
        median(row[k] for row in data for k in [8, 11]),
    )
    print(
        "over 2 after restoration",
        sum(r[23] for r in data if r[23] != ""),
        "peak",
        max(r[24] for r in data if r[24] != ""),
    )
print(
    "WebGL faster",
    sum(
        d[k]["warm"]["median"] < d[k[:2] + ("gpu",)]["warm"]["median"]
        for d in [forward, reverse]
        for k in d
        if k[2] == "gl"
    ),
    "of 10",
)
with (base / "across.csv").open("w", newline="") as f:
    out = csv.writer(f, lineterminator="\n")
    out.writerow(
        (
            "route",
            "frame",
            "intersection",
            "coverage_mismatch",
            "above2_intersection",
            "peak_intersection",
        )
    )
    for folder, i, api in forward:
        if api != "gl":
            continue
        a, b = (
            Image.open(base / "forward" / f"{folder}-{i}-{n}.png").convert("RGBA")
            for n in ["gl", "gpu"]
        )
        q = np.asarray(ImageChops.difference(a, b))
        both = (np.asarray(a)[:, :, 3] > 0) & (np.asarray(b)[:, :, 3] > 0)
        peak = q[:, :, :3].max(axis=-1)
        out.writerow(
            (
                folder,
                i,
                both.sum(),
                (q[:, :, 3] != 0).sum(),
                (peak[both] > 2).sum(),
                peak[both].max(),
            )
        )
for key, d in load("isolate4k").items():
    w = d["samples"]
    print(
        key,
        "4k",
        sum(s["liveVsDirect"]["over"] for s in w),
        max(s["liveVsDirect"]["peak"] for s in w),
        "after one",
        sum(s["oneRestored"]["over"] for s in w),
        max(s["oneRestored"]["peak"] for s in w),
    )

with (base / "texels.csv").open("w", newline="") as f:
    out = csv.writer(f, lineterminator="\n")
    out.writerow(
        [
            "height",
            "route",
            "frame",
            "api",
            "x",
            "y",
            "original_depth",
            "reconstructed_depth",
            "changed",
            "above2",
            "peak",
            "after_one_above2",
            "after_one_peak",
        ]
    )
    for name in ("isolate", "isolate4k"):
        for key, d in load(name).items():
            items = d["samples"]
            assert all(q["savedVsDirect"]["touched"] == 0 for q in items)
            assert all(q["liveVsDirect"]["miss"] == 0 for q in items)
            assert max(q["oneRestored"]["peak"] for q in items) <= 1
            out.writerow(
                [
                    d["h"],
                    *key,
                    *d["largest"],
                    sum(q["liveVsDirect"]["touched"] for q in items),
                    sum(q["liveVsDirect"]["over"] for q in items),
                    max(q["liveVsDirect"]["peak"] for q in items),
                    sum(q["oneRestored"]["over"] for q in items),
                    max(q["oneRestored"]["peak"] for q in items),
                ]
            )
