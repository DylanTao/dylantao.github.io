"""Check every scoped pass including every visibility probe with zero coverage."""
from pathlib import Path
import csv,json,math,sys
base = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent
def rows(file):
    return list(csv.DictReader((base/file).open()))
info=json.loads((base/"capture.json").read_text())
sample=info["settled"]
assert len(sample["passes"])==50
assert len(set(sample["samples"]))==1
assert len(set(sample["background"]+[sample["initial"]]))==1
assert len(set(sample["full"]))==1
assert all(not r["changed"] for r in sample["passes"][-26:])
assert all(f["records"]==1718 for f in info.values())
assert all(f["sha256"]==sample["sha256"] for f in info.values())
assert all(f["samples"]==sample["samples"] for f in info.values())
assert all(f["full"][0]==sample["full"][0] for f in info.values())
assert all(f["background"][-1]==sample["initial"] for f in info.values())
assert len(sample["objects"])==7
coverage={i:o["coverage"] for i,o in enumerate(sample["objects"])}
assert sum(n==0 for n in coverage.values())==4
samples=rows("summary.csv")
tests={r["test"]:r for r in samples}
probe=rows("inputs.csv")
assert list(map(int,[r['step'] for r in probe]))==list(range(len(probe)))
scoped=[r for r in probe if not int(r["global"])]
global_controls=[r for r in probe if int(r["global"])]
for mode in ["first","second","reverse","preserve","zero","vanilla","again"]:
    sample=[r for r in scoped if r["run"]==mode]
    assert {int(r["id"]) for r in sample}==set(range(7))
    assert len(sample)==(31 if mode in ("first","second") else 7)
    if mode in ("first","second"):
        for object_index,n in coverage.items():
            fields=[int(r["field"]) for r in sample if int(r["id"])==object_index]
            assert fields==([1,2,3,4,5,6,7,8,8] if n else [1])
assert len(global_controls)==3 and all(int(r["changed"])>0 for r in global_controls)
assert int(tests["scoped_mips"]["samples"])==len(scoped)*10
assert int(tests["scoped_mips"]["changed"])==sum(int(r["changed"]) for r in scoped)
assert int(tests["pilot_wg"]["fails"])>0
assert int(tests["glass"]["samples"])==1718
assert int(tests["isolated_native"]["changed"])==0
assert len(tests)==len(samples)
for name in ["full_both","full_restored","full_after","both_return","glass","rebuilt","isolated_wg","isolated_rebuilt"]:
    assert name in tests
for r in samples:
    name=r["test"]
    assert math.isfinite(float(r["max"]))
    if name in {"probe_change","pilot_wg","unscoped_mips"}:
        continue
    assert float(r["max"])<=1/1024 and not int(r["fails"]),r
    if name.endswith("_z") or name.startswith(("mip","full_","both_return")):
        assert not int(r["changed"]),r
print("All",len(scoped)*10,"source levels, frame controls, depth and transmitted colour gates passed")
