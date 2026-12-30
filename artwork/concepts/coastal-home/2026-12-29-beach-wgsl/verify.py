"""Validate the published counts. The cross-visit gate is deliberately strict by default."""

import argparse
import csv
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--tables", type=Path, default=Path(__file__).resolve().parent)
parser.add_argument(
    "--paired-only",
    action="store_true",
    help="report independent-visit failures without requiring them to pass",
)
args = parser.parse_args()
cameras = {"approach0", "approach2", "approach7", "crossing0", "crossing16"}


def select(table, **match):
    with (args.tables / (table + ".csv")).open(newline="") as f:
        rows = [
            r
            for r in csv.DictReader(f)
            if r["light"] == light and all(r[k] == v for k, v in match.items())
        ]
    assert {r["camera"] for r in rows} == cameras
    if table == "waves":
        times = range(1 if match["family"] == "motion" else 0, 4)
        assert len(rows) == len(times) * 5 and {
            (r["camera"], int(r["offset"])) for r in rows
        } == {(c, t) for c in cameras for t in times}
    else:
        assert len(rows) == 5
    return rows


def total(rows, col):
    return sum(int(r[col]) for r in rows)


def peak(rows):
    return max(float(r["peak"]) for r in rows)


fail = []
for light in ("winter", "solar"):
    print(light)
    for name in (
        "coverage",
        "colour",
        "albedo",
        "normal",
        "roughness",
        "reference_material",
    ):
        rows = select("compare", value=name)
        assert peak(rows) <= (0 if name == "coverage" else 1 / 1024)
        print(name, total(rows, "pixels"), total(rows, "any"), peak(rows))
    for name in ("first_reference", "first_material"):
        n = total(select("compare", value=name), "over_1_1024")
        if n:
            fail.append((light, "mirror", name, n))
    depth = select("frozen")
    assert total(depth, "sun_patch") == (5 if light == "solar" else 0)
    assert total(depth, "depth_match") > 200000
    n = 0
    for name in ("foundation", "mainland", "ceiling", "beach", "tideline", "glass"):
        rows = select("groups", group=name)
        assert peak(rows) <= 1 / 1024 and total(rows, "covered") > 0
        assert total(depth, name) <= total(rows, "covered")
        if name in ("foundation", "mainland", "ceiling"):
            assert total(rows, "control_any") == 0
        if name in ("beach", "tideline"):
            assert total(rows, "control_any") > 0.95 * total(rows, "covered")
        if name == "mainland":
            assert total(rows, "well_off_any") > 0
        n += total(rows, "covered")
        print(name, total(rows, "covered"), total(depth, name), peak(rows))
    assert n == total(select("compare", value="colour"), "pixels")
    assert total(select("shores", trial="dry"), "any") == 0
    fixed = select("shores", trial="reordered")
    print("wetness", total(fixed, "any"), total(fixed, "over_1_1024"), peak(fixed))
    assert all(int(r["over_1_1024"]) > 0 for r in fixed)
    for trial in ("live", "paired", "frozen"):
        for label in ("material", "control", "motion"):
            rows = select("waves", trial=trial, family=label)
            n = total(rows, "over2")
            print(
                trial, label, total(rows, "covered"), total(rows, "any"), n, peak(rows)
            )
            if label == "material":
                if trial == "live" and n:
                    fail.append((light, trial, label, n))
                else:
                    assert n == 0
            else:
                assert n > 0
        if trial != "paired":
            assert total(select("waves", trial=trial, family="repeat"), "any") == 0
        if trial == "frozen":
            assert (
                total(select("waves", trial=trial, family="control"), "over2") > 100000
            )
            assert total(select("waves", trial=trial, family="reference"), "over2") > 0
    assert total(select("waves", trial="live", family="dry"), "any") == 0
    fix = select("waves", trial="live", family="reordered")
    print("wetness waves", total(fix, "any"), total(fix, "over2"), peak(fix))
    assert total(fix, "over2") > 0
    n = total(select("waves", trial="live", family="reference"), "over2")
    if n:
        fail.append((light, "live", "reference", n))
    with (args.tables / "swash.csv").open(newline="") as f:
        pilot = {
            (r["mask"], r["trial"]): r for r in csv.DictReader(f) if r["light"] == light
        }
    for name in ("first_raw", "first_reference"):
        if int(pilot["full", name]["any"]):
            fail.append(
                (light, "swash pilot baseline", name, int(pilot["full", name]["any"]))
            )
    for mask, name in (("frozen", "wet_gl_wg"), ("full", "wet_composite")):
        r = pilot[mask, name]
        if float(r["peak"]) > 1 / 1024 or int(r["over_1_1024"]):
            fail.append((light, mask, name, int(r["over_1_1024"])))
    assert int(pilot["frozen", "gpu_delta"]["over_1_1024"]) > 0
    print("swash pilot", pilot["full", "wet_composite"]["peak"])
print("Matched checks passed.")
if fail:
    print("Independent visits fail", fail)
    if not args.paired_only:
        raise SystemExit(1)
