"""Compare the diagnostic pass only where the real 14-draw scene left sky. Use the original failure masks."""
from pathlib import Path
import json
import sys
import numpy as np

native, original, stages, *parts = map(Path, sys.argv[1:])
frames = json.loads((native / "inputs.json").read_bytes())["frames"]
keys = ["ray","slopes","surface"][:len(parts)]
assert 1 <= len(parts) <= 3
gate = 1/1024


def field(path, name, channels=4):
    return np.memmap(path / f"{i}-{name}", "<f4", "r", shape=(count,channels))


def summary(x):
    assert np.isfinite(x).all()
    return {"count":int(np.count_nonzero(x)),"max":float(x.max(initial=0))}


def compact(v):
    return [float(t) for t in v]


report=[]
for i,frame in list(enumerate(frames))[1:]:
    w,h=frame["w"],frame["h"]
    count=w*h
    mask=np.fromfile(original/f"{i}-gpu-id","u1")==15
    a=field(native,"gl-sky")[mask,:3]
    b=field(original,"gpu-light")[mask,:3]
    err=np.abs(a-b).max(axis=-1)
    fail=np.flatnonzero(err>gate)
    record={"pose":i,"tested":len(a),"over":len(fail),"peak":float(err.max(initial=0))}
    report.append(record)
    if not len(a):
        continue
    sites=np.flatnonzero(mask)[fail]
    findings=[{"xy":[int(j%w),int(j//w)],"error":float(v)} for j,v in zip(sites,err[fail])]
    record["failures"]=findings
    for key,part in zip(keys,parts):
        gl=field(stages,"gl-"+key)[mask]
        wg=field(part,"gpu-light")[mask]
        assert np.array_equal(mask,np.fromfile(part/f"{i}-gpu-id","u1")==15)
        dif=np.abs(gl-wg)
        record[key]={"all":[summary(x) for x in dif.T],"failed":[summary(x) for x in dif[fail].T]}
        for name,v,wgval in zip(findings,gl[fail],wg[fail]):
            name[key]={"gl":compact(v),"gpuMinusGl":compact(wgval-v)}
            # Both models start from the very same ray and offset. The resulting
            # hit coordinates only diagnose the effect of rounding on texture lookup.
            if key == "ray" and v[3] > 0:
                eye = np.array(frame["sky"]["cameraPosition"], dtype=np.float32)
                fused = (eye + v[:3].astype(np.float64)*v[3]).astype(np.float32)
                split = eye + v[:3]*v[3]
                name["hitModel"] = {"fused":compact(fused),"fusedMinusSeparate":compact(fused-split)}
print(json.dumps(report,indent=2))
