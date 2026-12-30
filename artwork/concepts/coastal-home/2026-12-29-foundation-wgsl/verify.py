"""Check independently generated tables from a capture or an archived run."""
from pathlib import Path
import csv
import os

root = Path(os.environ.get("WORK", Path(__file__).resolve().parent))
run = os.environ.get("RUN")
def table(archive, local):
    with (root/(local if run else archive)).open(newline="") as f:
        return list(csv.DictReader(f))
cameras = {"approach0", "approach2", "approach7", "crossing0", "crossing16"}
expected = {(c, str(i)) for i in range(4) for c in cameras}
results = table("compare.csv", f"{run}/compare.csv")
def check(test, label, limit=None):
    rows = [r for r in results if r["test"]==test and r["value"]==label]
    assert len(rows)==5 and {r["camera"] for r in rows}==cameras
    count = sum(int(r["pixels"]) for r in rows)
    changed = sum(int(r["any"]) for r in rows)
    peak = max(float(r["peak"]) for r in rows)
    mean = sum(float(r["mae"])*int(r["pixels"]) for r in rows)/count
    print(test, label, count, changed, peak, format(mean, ".8g"))
    if limit is not None:
        assert 0<=peak<=limit, (test, label, peak)
    return changed

check("isolated", "coverage", 0)
for label in ("colour","albedo","normal","roughness"):
    check("isolated", label, 1/1024)
assert check("isolated", "control") > 100000
check("mirror", "first_reference")
check("mirror", "first_material")
check("mirror", "reference_material", 1/1024)
assert check("mirror", "reference_control") > 100000

for paired in (False, True):
    rows = table("paired.csv" if paired else "waves.csv", "water-paired/waves.csv" if paired else "water-test/waves.csv")
    for kind in (["material","control"] if paired else ["material","reference","control","repeat"]):
        data = [r for r in rows if r["family"]==kind]
        assert len(data)==20 and {(r["camera"],r["offset"]) for r in data}==expected
        covered, any_change, large = [sum(int(r[key]) for r in data) for key in ("covered","any","over2")]
        peak = max(int(r["peak"]) for r in data)
        print("paired" if paired else "live",kind,covered,any_change,large,peak)
        if kind=="control":
            assert large>100000
        elif kind=="repeat":
            assert peak==0
        else:
            assert large==0 and peak<=2
    assert len([r for r in rows if r["family"]=="motion" and int(r["any"])>0])==15