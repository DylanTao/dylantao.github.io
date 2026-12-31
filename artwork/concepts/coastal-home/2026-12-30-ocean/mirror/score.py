"""Strict linear comparison. Report whole frames, then separate geometric causes.
The native mirror has depth, not primitive IDs. All mirror IDs here are the replay's.
"""
from pathlib import Path
from hashlib import sha256
import json
import sys
import numpy as np

LIMIT = 1 / 1024

def inputs(path):
    return json.loads(path.read_bytes())

def pixels(dir, hashes, name, kind, shape):
    raw = (dir / name).read_bytes()
    entry = hashes[name]
    assert sha256(raw).hexdigest() == (entry["hash"] if isinstance(entry, dict) else entry), name
    a = np.frombuffer(raw, kind).reshape(shape)
    assert np.isfinite(a).all(), name
    return a

def stats(values):
    return dict(samples=values.size, over=int((values > LIMIT).sum()), above01=int((values > 0.01).sum()),
                peak=float(values.max(initial=0)), average=float(values.mean(dtype="f8")) if values.size else 0.)

def combine(rows):
    count = sum(r["samples"] for r in rows)
    return dict(samples=count, over=sum(r["over"] for r in rows), above01=sum(r["above01"] for r in rows),
                peak=max(r["peak"] for r in rows),
                average=sum(r["samples"]*r["average"] for r in rows) / max(count, 1))

def score(stem, tag, n):
    path = Path(stem+"-ocean-mirror") / tag
    native = Path(stem+"-ocean-gl") / ("native"+n)
    prev = Path(stem+"-beach-check") / ("trial"+n)
    c = inputs(path/"run.json")
    g = inputs(native/"inputs.json")
    ref = inputs(prev/"run.json")
    assert c["browser"] == g["browser"] == ref["browser"]
    assert c["material"] == ref["material"]
    assert c["lighting"]["externalMirrorBytesPerPose"] == 0
    assert not any("mirror" in k and "-gpu-" not in k for k in c["hashes"])
    shape = g["h"],g["w"]
    assert shape == (c["h"],c["w"])
    frames = []
    for i in range(1,7):
        gl = lambda k,t,s: pixels(native,g["assets"],f"{i}-{k}",t,s)
        gpu = lambda k,t,s: pixels(path,c["hashes"],f"{i}-gpu-{k}",t,s)
        ids = gpu("id","u1",shape)
        native_ids = gl("gl-id","u1",shape)
        assert np.array_equal(ids,np.where(native_ids,native_ids,15)), i
        assert np.array_equal(gpu("depth","<f4",shape),gl("gl-depth","<f4",shape)), i
        rgb = gpu("light","<f4",(*shape,4))
        assert np.array_equal(rgb[...,3],ids)
        keep = pixels(prev,ref["hashes"],f"{i}-gpu-light","<f4",rgb.shape)
        water = ids == 12
        assert not np.any((rgb.view("<u4") != keep.view("<u4"))[~water]), "Changed non-water"
        errors = np.max(np.abs(rgb[water,:3]-gl("gl-lit","<f4",rgb.shape)[water,:3]),axis=1)
        f = g["frames"][i]["mirror"]
        s = f["h"],f["w"]
        z = gpu("mirrorz","<f4",s)
        reference = gl("mirror-depth","<f4",s)
        actual = gpu("mirror","<f2",(*s,4)).astype("f4")
        expected = gl("mirror-color","<f2",(*s,4)).astype("f4")
        delta = np.abs(actual[...,:3]-expected[...,:3]).max(-1)
        which = actual[...,3]
        assert np.isin(which,[*range(1,12),13,14,15]).all(),np.unique(which)
        sky = which == 15
        assert np.array_equal(sky,z==1)
        matched = z == reference
        classes = {
            "sky": sky & matched,
            "rocks": matched & (which<=11),
            "sand": matched & (which>=13) & ~sky,
            "nativeOnly": sky & (reference<1),
            "trialOnly": ~sky & (reference==1),
            "nativeCloser": (~sky) & (reference<z),
            "trialCloser": (reference<1) & (z<reference),
        }
        assert np.all(sum(x.astype("u1") for x in classes.values()) == 1)
        report = {label:stats(delta[mask]) for label,mask in classes.items()}
        report["allMirror"]=stats(delta)
        report["ocean"]=stats(errors)
        report["depthMismatch"]=int((~matched).sum())
        report["mirrorOwners"]={str(int(k)):int(v) for k,v in zip(*np.unique(which,return_counts=True))}
        frames.append(report)
        print(i,"ocean",report["ocean"]["over"],"/",errors.size,"mirror",report["allMirror"]["over"],"/",delta.size,
            "depth",report["depthMismatch"])
    keys=["depth","light","id","mirror","mirrorz"]
    repeat = {k:c["hashes"]["1-gpu-"+k]==c["hashes"]["6-gpu-"+k] for k in keys}
    source = {k:g["assets"]["1-"+k]["hash"]==g["assets"]["6-"+k]["hash"] for k in ["mirror-depth","mirror-color","gl-lit","gl-id","gl-depth"]}
    distinct = {k:combine([f[k] for f in frames[:5]]) for k in [*classes,"allMirror","ocean"]}
    depthMismatch=sum(f["depthMismatch"] for f in frames[:5])
    passed=all(source.values()) and all(repeat.values()) and not (distinct["ocean"]["over"] or distinct["allMirror"]["over"] or depthMismatch)
    print(json.dumps(dict(passed=passed,depthMismatch=depthMismatch,repeat=repeat,nativeRepeat=source,distinct=distinct),indent=2))
    return dict(stage=c["stage"],limit=LIMIT,passed=passed,depthMismatch=depthMismatch,repeat=repeat,nativeRepeat=source,
                distinct=distinct,frames=frames,resources=c["info"]["mirror"],lighting=c["lighting"])

if __name__=="__main__":
    stem, tag, n=sys.argv[1:]
    tag = tag[1:] if tag.startswith('=') else tag+n
    result=score(stem,tag,n)
    output=Path(stem+"-ocean-mirror")/(tag+".json")
    output.write_text(json.dumps(result,indent=2)+"\n")
    sys.exit(0 if result["passed"] else 1)
