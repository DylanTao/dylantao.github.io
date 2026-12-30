"""Recheck the archived error, mask and sensitivity gates without a graphics device."""

import csv
from pathlib import Path
import sys

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("samples.csv")
with path.open(newline="") as f:
    rows = list(csv.DictReader(f))
tests = {(float(r["clock"]), r["test"]): r for r in rows}
assert len(tests) == len(rows) == 48
for t in (5, 5.175, 5.35, 5.7):
    for name in ("coverage", "exposure"):
        r = tests[t, name]
        assert int(r["samples"]) == 384**2 and int(r["changed"]) == 0
    film = int(tests[t, "normal"]["samples"])
    seen = int(tests[t, "blend"]["samples"])
    assert film > 20000 and 10000 < seen <= film
    for name in ("raw", "normal", "radiance", "blend", "dark", "source_over"):
        r = tests[t, name]
        assert int(r["samples"]) == (seen if name in ("blend", "source_over") else film)
        assert 0 <= int(r["changed"]) <= int(r["samples"])
        assert int(r["over_1_1024"]) == 0 and 0 <= float(r["peak"]) <= 1 / 1024
    for name in ("gl_no_env", "wg_no_env", "motion_rgb", "motion_env"):
        r = tests[t, name]
        n = int(r["samples"])
        assert n == (film if name == "gl_no_env" else seen)
        if t == 5 and name.startswith("motion"):
            assert not int(r["changed"])
        else:
            assert 0.75 * n < int(r["over_1_1024"]) <= int(r["changed"]) <= n
print("Matched masks, moving film, reflection, source-over, controls and motion passed.")
