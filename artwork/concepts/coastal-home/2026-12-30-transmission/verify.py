"""Check all captured rows, including controls, without running WebGPU."""
import csv,json,math,sys
from pathlib import Path
args=[x for x in sys.argv[1:] if x!="--strict"]
root=Path(args[0]) if args else Path(__file__).parent
info=json.loads((root/"frames.json").read_text())
def table(name):
    rows=list(csv.DictReader((root/f"{name}.csv").open()))
    assert rows
    return rows
def results(name):
    rows=table(name)
    m={(int(r["view"]),r["test"]):r for r in rows}
    assert len(m)==len(rows)
    for view,frame in enumerate(info[name]["frames"]):
        assert frame["w"]==640 and frame["h"]==360
        assert frame["records"]==sum(o["coverage"] for o in frame["objects"])
        for tag in ["full_after","full_restored","both_return","full_both"]:
            assert int(m[view,tag]["samples"])==640*360
            assert int(m[view,tag+"_z"]["changed"])==0
            if tag!="full_both":
                assert int(m[view,tag]["changed"])==0
        for j in range(10):
            assert int(m[view,"mip"+str(j)]["changed"])==0
        if frame["records"]:
            for key in ["glass","control","response","rebuilt","rebuilt_control","rebuilt_response","isolated_wg","isolated_rebuilt"]:
                assert int(m[view,key]["samples"])==frame["records"]
    for (_,tag),r in m.items():
        peak=float(r["max"])
        assert math.isfinite(peak) and peak>=0
        if name!="pilot" and tag not in ("probe_change","pilot_wg","unscoped_mips","scoped_mips"):
            assert peak<=1/1024 and int(r["fails"])==0,(name,r)
    return m
shore,pilot,crop=map(results,("shore","pilot","crop"))
rays=table("rays")
assert len(rays)==2 and (1,"glass") not in shore
assert all(float(r["distance"])==0 and float(r["roughness"])==1 and float(r["lod"])>9 for r in rays)
assert int(pilot[0,"glass"]["fails"])>0
frame=info["crop"]["frames"][0]
scoped=[r for r in frame["passChecks"] if not r["unscoped"]]
visible=[r for r in scoped if frame["objects"][r["object"]]["coverage"]]
assert visible and all(not r["changed"] for r in visible)
assert len(visible)==9*sum(obj["coverage"]>0 for obj in frame["objects"])
n=sum(len(r["changed"]) for r in scoped)
assert int(crop[0,"scoped_mips"]["changed"])==n
print(len(visible)*10, "source levels matched across sampled materials")
print(n,"source levels changed on zero-coverage checks")
assert int(crop[0,"unscoped_mips"]["changed"])>0
assert int(crop[0,"pilot_wg"]["fails"])>0
assert int(crop[0,"glass"]["samples"])>1000
print("Full frame controls and sampled colour gates passed. Adverse control reproduced.")
if "--strict" in sys.argv and n:
    raise SystemExit("Strict source stability failed on empty visibility probes")
