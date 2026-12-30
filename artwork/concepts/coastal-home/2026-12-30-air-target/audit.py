"""Review stored depth-test receipts without a browser."""

import json, sys
from pathlib import Path

p = Path(sys.argv[1])
d = json.loads(p.read_text())


def demand(ok, msg):
    if not ok:
        raise ValueError(msg)


baseline = d["cases"]["control"]
expected = {x["label"]: x for x in baseline["rows"]}
demand(len(expected) >= 13 and ("depth" in d["cases"] or "live" in d["cases"]), "missing cases")
demand(
    {"day", "print", "under", "print-under", "surfaced", "returned", "reset", "desktop", "phone"} <= set(expected),
    "incomplete transitions",
)


def bytes_for(rows):
    return sum(v["bytes"] for v in rows)


def count(rows):
    return rows[-1]["samples"]


failed = []
for mode, run in d["cases"].items():
    demand(
        run["hardware"] == baseline["hardware"] and run["revision"] == baseline["revision"],
        "unmatched hardware or code",
    )
    demand(len(run["rows"]) == len(expected), "incomplete run")
    print(mode)
    for a in run["rows"]:
        label = a["label"]
        ref = expected[label]
        for key in ("w", "h", "samples", "sub", "printed", "exterior", "scene"):
            demand(a[key] == ref[key], mode + " " + label + " " + key)
        if mode != "control":
            demand(a["beauty"] == "rt2", label + " beauty")
        demand(a["scene"][0]["depth"] == "texture", label + " scene depth")
        for key in ("beforeBloom", "hdr", "final"):
            if a[key] != ref[key]:
                failed.append(mode + "/" + label + "/" + key)
        if a["sub"]:
            demand(a["air"] is None and a["post"] == a["beauty"], label + " submersion")
            continue
        demand(a["post"] != a["beauty"] and len(a["air"]) > 0, label + " haze")
        for b in a["air"]:
            demand(b["colorBits"] == 64, label + " format")
            demand((b["depth"] == "none") == (mode != "control"), label + " attachment")
            demand((b["bits"] == 0) == (mode != "control"), label + " bits")
            demand(
                b["bytes"] == a["w"] * a["h"] * max(1, b["samples"]) * (b["colorBits"] + b["bits"]) / 8,
                label + " payload",
            )
        demand(count(a["air"]) == (0 if mode in ("single", "live") else count(ref["air"])), label + " samples")
        if mode != "control" and label in ("day", "phone", "desktop", "wide", "4k"):
            delta = bytes_for(ref["air"]) - bytes_for(a["air"])
            print(
                f"  {label} {a['w']}x{a['h']} {a['samples']} requested, {count(ref['air'])} actual, {delta / 1048576:.2f} MiB removed"
            )
print("Comparison failures", d["failed"])
demand(not failed and not d["failed"], "one or more comparisons failed")
