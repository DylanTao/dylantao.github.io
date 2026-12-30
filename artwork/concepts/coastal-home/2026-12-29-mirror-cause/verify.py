"""Keep live stability and the deliberate before/after intervention distinct."""

from pathlib import Path
import argparse
import csv
import json
import os
import shutil

cli = argparse.ArgumentParser()
cli.add_argument("--collect", help="folder containing the offline intervention outputs")
args = cli.parse_args()
if args.collect:
    root = Path(os.environ["WORK"])
    dest = root / "tables"
    dest.mkdir()
    for filename in ("rgb.csv", "poses.csv", "hashes.csv"):
        shutil.copyfile(root / args.collect / filename, dest / filename)
    for filename in ("inputs.csv", "mirror.csv", "sources.csv", "waves.csv"):
        all_rows = []
        for phase in ("before", "after"):
            with (root / phase / filename).open(newline="") as f:
                all_rows.extend({"stage": phase, **r} for r in csv.DictReader(f))
        with (dest / filename).open("w", newline="") as f:
            out = csv.DictWriter(f, fieldnames=list(all_rows[0]), lineterminator="\n")
            out.writeheader()
            out.writerows(all_rows)
else:
    dest = Path(__file__).resolve().parent


def data(name, **labels):
    with (dest / (name + ".csv")).open(newline="") as f:
        return [
            r for r in csv.DictReader(f) if all(r[k] == v for k, v in labels.items())
        ]


if not args.collect:
    assert len(data("april")) == 15
    for variant in ("late", "pin2", "pin3"):
        spring = data("april", **{"pass": variant})
        assert [int(r["frame"]) for r in spring] == [48, 62, 76, 90, 104]
        assert all(int(r["early_ms"]) > 600 > int(r["late_ms"]) for r in spring[1:])
        if variant == "pin2":
            assert all(
                r["same_pose_f32"] == "1" and r["early_bound_m"] == r["late_bound_m"]
                for r in spring
            )
            assert all(r["mirror_changed"] == r["stone_changed"] == "0" for r in spring)
        else:
            assert any(r["same_pose_f32"] == "0" for r in spring)
            assert any(int(r["mirror_over"]) > 0 for r in spring)
    normal = data("outside", mode="outside")
    assert len(normal) == 6 and all(float(r["shadow"]) > 0 for r in normal)
    assert [r["variant"] for r in normal if r["run"].startswith("same")] == [
        "base",
        "work",
        "work",
        "base",
    ]
    frozen = data("outside", mode="outside:shadowFrozen")
    assert len(frozen) == 2
    assert float(frozen[0]["shadow"]) > 0 and float(frozen[1]["shadow"]) == 0


def render(stage, test):
    rows = data("mirror", stage=stage, test=test)
    assert len(rows) == 3 and {r["pose"] for r in rows} == {"0", "2", "7"}
    return sum(int(r["over_1_1024"]) for r in rows)


def water(stage, family):
    rows = data("waves", stage=stage, family=family)
    assert len(rows) == 12 and {(r["camera"], r["offset"]) for r in rows} == {
        ("approach" + i, str(t)) for i in ("0", "2", "7") for t in range(4)
    }
    return sum(int(r["over2"]) for r in rows)


for stage in ("before", "after"):
    assert water(stage, "repeat") == 0
    movement = data("waves", stage=stage, family="motion")
    assert len(movement) == 9 and all(int(r["over2"]) > 0 for r in movement)
    print(
        stage,
        "native mirror >1/1024",
        render(stage, "full"),
        "water >2",
        water(stage, "late"),
    )
assert render("before", "full") > 0 and render("before", "isolated") > 0
assert (
    render("before", "interleaved_before") > 0
    and render("before", "interleaved_after") == 0
)
assert render("before", "isolated_after") == 0
assert water("before", "raw") > 0 and water("before", "aligned") == 0
for label in (
    "GPU_A-to-GL_A",
    "GPU_B-to-GL_B",
    "bias-to-B",
    "aligned-to-A",
    "aligned-to-GL-A",
):
    entries = data("rgb", test=label)
    assert len(entries) == 3 and all(float(e["peak"]) <= 1 / 1024 for e in entries), (
        label
    )
for label in ("none-to-B", "normal-to-B", "depth-to-B", "control-to-A"):
    assert sum(int(v["over_1_1024"]) for v in data("rgb", test=label)) > 0
for stage in ("before", "after"):
    digest = {r["value"] for r in data("sources", stage=stage, input="controller.mjs")}
    assert len(digest) == 1
    if stage == "before":
        old = digest
    else:
        shadows = data("sources", stage=stage, input="shadow-cache.mjs")
        assert (
            old != digest
            and len(shadows) == 2
            and len({r["value"] for r in shadows}) == 1
        )
for pose in (0, 2, 7):
    hashes = {r["value"] for r in data("sources", input=f"pose_{pose}")}
    assert len(hashes) == 1
    for stage in ("before", "after"):
        fits = {
            r["load"].removeprefix("fixed-"): json.loads(r["value"])
            for r in data("sources", stage=stage, input=f"fit_{pose}")
        }
        first, last = fits["early"], fits["late"]
        assert first[1] > 600 and first[2] == first[3] == last[3]
        if pose:
            assert last[1] < 600 and last[2] > last[3]
            assert (first[4:] == last[4:]) == (stage == "after")
assert render("after", "isolated") == 0 and render("after", "full") == 0
assert render("after", "original_settled") == 0
assert all(int(r["any"]) == 0 for r in data("mirror", stage="after"))
assert water("after", "late") == 0
assert all(int(r["any"]) == 0 for r in data("waves", stage="after", family="late"))
print("Matched-input intervention and live regression checks passed.")
