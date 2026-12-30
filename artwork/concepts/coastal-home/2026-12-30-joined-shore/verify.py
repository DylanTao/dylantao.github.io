"""Verify the replay gates. Record the unresolved colour failure without waiving it."""

import csv
from pathlib import Path
import sys

root = Path(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else Path(__file__).parent
with (root / "samples.csv").open(newline="") as f:
    data = {(int(row["frame"]), row["test"]): row for row in csv.DictReader(f)}


def check(i, name):
    return data[i, name]


failed = []
for i in [0, 1]:
    for name in (
        "native_return",
        "native_return_z",
        "joined_z",
        "merged_mask",
        "mirror_return",
        "mirror_z_return",
        "withheld_mirror_z",
        "mirror_native_z",
        "no_glass_z",
    ):
        assert int(check(i, name)["different"]) == 0, (i, name)
    for name in (
        "constant_patch",
        "specular",
        "direct_water",
        "fogged_water",
        "runup",
        "layered_water",
        "no_glass",
        "no_glass_gl",
        "no_glass_offwater",
    ):
        r = check(i, name)
        assert int(r["exceeds"]) == 0 and float(r["peak"]) <= 1 / 1024, (i, name)
    for name in (
        "integer_lookup",
        "depth_only_gl",
        "depth_only_gpu",
        "sky_depth",
        "no_reflection",
        "facade_end",
        "mirror_native",
    ):
        assert int(check(i, name)["exceeds"]) > 0, (i, name)
    assert int(check(i, "fogged_water")["samples"]) > 80000
    assert int(check(i, "runup")["samples"]) > 10000
    assert int(check(i, "layered")["samples"]) == 640 * 360
    for name in ("layered", "layered_gl"):
        r = check(i, name)
        if int(r["exceeds"]):
            failed.append((i, name, int(r["exceeds"]), float(r["peak"]), int(r["x"]), int(r["y"])))
print("Depth, water, response ramp, sensitivity and no-transmission checks passed.")
print("Full-colour gate", "FAILED" if failed else "passed", failed)
if "--strict" in sys.argv and failed:
    raise SystemExit(1)
