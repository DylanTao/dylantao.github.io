"""Use python report.py for the exported records. Pass a raw run folder to collect in an empty cwd."""
import csv
from hashlib import sha256
import json
from math import ceil, isclose, gcd
from pathlib import Path
from statistics import median
import sys

cameras = ["approach0", "approach2", "approach7", "crossing0", "crossing16"]
order = [(o,c,a) for o,cams,apis in (("forward",cameras,("gl","gpu")),("reverse",cameras[::-1],("gpu","gl")))
        for c in cams for a in apis]
phases = ("adapterDevice", "pipeline", "setup", "submitDrain", "first")

def digest(p):
    return sha256(p.read_bytes()).hexdigest()

def write(file, rows):
    with open(file, "x", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)

def collect(root):
    rows, batches = [], []
    for section, camera, api in [("pilot", cameras[0],"gl"), *order]:
        name = api + "-" + camera
        base = root / section
        d = json.loads((base / (name+".json")).read_bytes())
        assert (d["section"],d["camera"],d["api"]) == (section,camera,api)
        assert d["stamp"] and d["isolated"] and d["draws"] == 4 and d["triangles"] == 109795
        assert (d["batch"],d["warm"],d["iterations"],len(d["samples"])) == (16,8,64,64)
        r = dict(order=section,camera=camera,api=api,gpu=d["gpu"],chromium=d["chromium"])
        r.update({p:round(d["startup"][p],6) for p in phases})
        r.update({k:d[k] for k in ("input","shader","reference")})
        for which in ("first", "last"):
            r[which+"_sha"] = digest(base / (name+"-"+which+".bin"))
            assert r[which+"_sha"] == d["reference"]
        rows.append(r)
        if section == "pilot":
            continue
        for j,s in enumerate(d["samples"]):
            batches.append(dict(order=section,camera=camera,api=api,batch=j,span_ns=s["ns"],submit_ms=round(s["wall"],6)))
    write("runs.csv",rows)
    write("batches.csv",batches)

def read(path):
    with path.open(encoding="utf-8",newline="") as f:
        return list(csv.DictReader(f))

def key(r):
    return r["order"],r["camera"],r["api"]

def pair(values):
    return round(median(values),6),round(sorted(values)[ceil(.95*len(values))-1],6)

def summary(samples):
    return (*pair([int(r["span_ns"])/16e6 for r in samples]),*pair([float(r["submit_ms"])/16 for r in samples]))

def report(root):
    rows=read(root/"runs.csv")
    samples=read(root/"batches.csv")
    assert len({r["chromium"] for r in rows})==1
    assert all(r["first_sha"] == r["last_sha"] == r["reference"] for r in rows)
    assert all(isclose(float(r["first"]),sum(float(r[k]) for k in phases[:-1]),abs_tol=.00001) for r in rows)
    pilot=rows.pop(0)
    assert key(pilot)==("pilot","approach0","gl")
    assert [key(r) for r in rows]==order
    assert [(key(r),int(r["batch"])) for r in samples]==[(k,i) for k in order for i in range(64)]
    assert all(int(r["span_ns"])>0 and float(r["submit_ms"])>0 for r in samples)
    print("Independent WebGL pilot", pilot["first"])
    stats={}
    for c in cameras:
        assert len({r["input"] for r in rows if r["camera"]==c})==1
        for a in ("gl","gpu"):
            assert len({r["reference"] for r in rows if r["camera"]==c and r["api"]==a})==1
    for a in ("gl","gpu"):
        runs=[r for r in rows if r["api"]==a]
        assert len({(r["shader"],r["gpu"]) for r in runs})==1
        for phase in phases:
            v=[float(r[phase]) for r in runs]
            print(a,phase,min(v),median(v),max(v))
        s=[r for r in samples if r["api"]==a]
        print(a,"timer span GCD",gcd(*(int(r["span_ns"]) for r in s)))
        for o in ("forward","reverse","all"):
            subset=[r for r in s if o=="all" or r["order"]==o]
            print(o,a,*summary(subset))
        for r in runs:
            stats[key(r)]=summary([s for s in samples if key(s)==key(r)])
    for k in order:
        print(*k,*stats[k])
    for i in range(4):
        print("WebGPU lower", i, sum(stats[o,c,"gpu"][i] < stats[o,c,"gl"][i] for o,c,a in order if a=="gl"), "/ 10")

if __name__=="__main__":
    if len(sys.argv)>1:
        collect(Path(sys.argv[1]))
        report(Path.cwd())
    else:
        report(Path(__file__).resolve().parent)
