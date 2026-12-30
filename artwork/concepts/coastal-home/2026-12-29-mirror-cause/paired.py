"""Check matched dates, camera frames, source hashes and native mirror results."""
import base64
import csv
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys
import numpy as np

root=Path(os.environ["WORK"])
mode=sys.argv[1]
assert mode in ("before","after")
out=root/mode
assert not (out/"mirror.csv").exists()
out.mkdir(exist_ok=True)
target=out/"swap-approach"/"captures"
target.mkdir(parents=True,exist_ok=True)
rows,programs,changes=[],[],[]
early,late,third=("early","late","validation") if mode=="before" else ("fixed-early","fixed-late","fixed-late")
folder=lambda k:root/k/"captures"
load=lambda k,n:json.loads((folder(k)/n).read_text())
labels=list(dict.fromkeys((early,late,third)))
meta={key:load(key,"frames.json") for key in labels}
for key in labels:
    assert meta[key]["hashes"]==meta[early]["hashes"]
    for asset,digest in sorted(meta[key]["hashes"].items()):
        programs.append([key,asset,digest])
if mode=="after":
    assert meta[early]["hashes"]["controller.mjs"]!=load("early","frames.json")["hashes"]["controller.mjs"],"Old controller still served"
shutil.copyfile(folder(early)/"frames.json",target/"frames.json")
def digest(entry):
    return hashlib.sha256(json.dumps(entry,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def signatures(raw):
    groups={"positions":[],"normals":[],"colors":[],"indices":[],"state":[]}
    for d in raw["draws"]:
        for attr,bucket in [("position","positions"),("normal","normals"),("color","colors"),("indices","indices")]:
            groups[bucket].append(d[attr])
        groups["state"].append([d[k] for k in ("name","material","count","ccw")])
        for name,v in d["uniforms"].items():
            if name in ("labPass","labGroup"):
                continue
            if name.endswith("shadowBias") or name.endswith("shadowNormalBias"): cat="bias"
            elif name.startswith("directionalShadowMatrix"): cat="shadow_matrix"
            elif name.endswith("Matrix"): cat="transforms"
            elif name.startswith(("point","spot","ambient","directional","hemi","slf","well","install","env")): cat="lighting"
            else: cat="material"
            groups.setdefault(cat,[]).append([name,v])
    for name,texture in raw["maps"].items():
        groups[name]=texture
    return {k:digest(v) for k,v in groups.items()}
def pixels(data):
    a=np.frombuffer(data,"<f2").reshape(-1,4).astype(float)
    assert np.isfinite(a).all()
    return a
def score(label,first,second):
    a,b=pixels(first),pixels(second)
    diff=np.abs(a-b).max(1)
    assert np.array_equal(a[:,3],b[:,3])
    rows.append([i,label,int((diff>0).sum()),int((diff>1/1024).sum()),float(diff.max()),float(diff.mean())])
    print(*rows[-1])
for j,i in enumerate([0,2,7]):
    states={k:load(k,str(i)+".json") for k in labels}
    first=meta[early]["data"][j]
    first_hash=signatures(states[early])
    for k in labels:
        obj=states[k]
        now=meta[k]["data"][j]
        assert obj["triangles"]==207766 and obj["calls"]==8
        assert now["frame"]==[48,62,76][j]
        assert obj["images"][0]==obj["images"][-1]
        for name in ("phase","seconds","eye","clip","proj","back"):
            assert np.array_equal(np.asarray(first[name],dtype="<f4"),np.asarray(now[name],dtype="<f4")),name
        if k!=early:
            for kind,sha in signatures(obj).items():
                changes.append([i,k,kind,first_hash[kind],sha,int(sha!=first_hash[kind])])
        fit=obj["fit"]
        u=obj["draws"][0]["uniforms"]
        m=u["directionalShadowMatrix[0]"]
        extent=.5/np.linalg.norm(m[::4][:3])
        normal=u["directionalLightShadows[0].shadowNormalBias"]
        bias=u["directionalLightShadows[0].shadowBias"]
        programs.append([k,f"pose_{i}",digest({n:now[n] for n in ("phase","seconds","eye","clip","proj","back")})])
        programs.append([k,f"fit_{i}",json.dumps([fit["frameSet"],round(fit["elapsed"]),fit["extent"],round(extent,6),normal,bias])])
    def isolated(k):
        return base64.b64decode(states[k]["images"][0])
    def full(k):
        return (folder(k)/f"{i}.hdr").read_bytes()
    score("isolated",isolated(early),isolated(late))
    score("full",full(early),full(late))
    named={"first":full(early),"repeat":full(early),"late":full(late)}
    if mode=="before":
        t=states[third]["trial"]
        score("interleaved_before",full(early),full(third))
        score("interleaved_after",full(early),base64.b64decode(t["alignedFull"]))
        score("isolated_after",isolated(early),base64.b64decode(t["aligned"]))
        named.update(raw=full(third),aligned=base64.b64decode(t["alignedFull"]))
    else:
        score("original_settled",(folder("early")/f"{i}.hdr").read_bytes(),full(early))
    for name,buf in named.items():
        (target/f"{i}-{name}.hdr").write_bytes(buf)
    shutil.copyfile(folder(early)/f"{i}.depth",target/f"{i}.depth")
for name,values,head in [
    ("mirror",rows,"pose,test,any,over_1_1024,peak,mean_max"),
    ("inputs",changes,"pose,load,category,settled_sha256,observed_sha256,changed"),
    ("sources",programs,"load,input,value")
]:
    with (out/(name+".csv")).open("w",newline="") as f:
        w=csv.writer(f,lineterminator="\n")
        w.writerow(head.split(","))
        w.writerows(values)