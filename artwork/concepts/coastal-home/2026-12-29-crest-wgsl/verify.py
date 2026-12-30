"""Recheck the archived validation and the failed UV control without a GPU."""

import csv
import os
import json
import subprocess
import sys
from pathlib import Path

here = Path(__file__).parent
film = Path(os.getenv("FILM", here.parent / "2026-12-29-film-wgsl"))
data = Path(sys.argv[1]) if len(sys.argv) > 1 else here
source = data / "crest.csv" if data == here else data / "crest/samples.csv"
control = data / "stale.csv" if data == here else data / "stale/samples.csv"
subprocess.run([sys.executable, str(film / "verify.py"), str(source)], check=True)
geo = json.loads((data / "geometry.json").read_text())
assert geo["extent"] == 1.18 and geo["vertices"] == 128 and geo["indices"] == 372 and geo["depthBytes"] == 8192
assert len(geo["basins"]) == 2
for basin in geo["basins"]:
    assert basin["faces"] == 62 and basin["minScale"] < 1 < basin["maxScale"] < 1.18


def read(file):
    with file.open(newline="") as f:
        return {(r["clock"], r["test"]): r for r in csv.DictReader(f)}


a, b = read(source), read(control)
assert a.keys() == b.keys()
for (time, test), item in a.items():
    stale = b[time, test]
    if test in ("normal", "radiance", "coverage", "exposure"):
        assert item == stale
    if test == "blend":
        assert int(item["samples"]) > 11451
        assert int(stale["over_1_1024"]) > 0.40 * int(item["samples"])
print("Wider film, original limits and failed old UV control verified.")
