"""Compare two independent shelf calculations to scoped controls. Never synthesize the neighboring materials."""
import numpy as np
import json, base64
import csv
from pathlib import Path
import sys
import hashlib

base, out = map(Path,sys.argv[1:3])
def raw(name):
    return np.fromfile(base / f"0-{name}.bin", "<f4").reshape(-1,4)
gate = 1/1024
frame, = json.loads((base / "frames.json").read_text())["data"]
lamp, = [i for i,d in enumerate(frame["draws"]) if d["lamp"]]
visible = raw("identity") * 4 == lamp + 1
strip, full = visible.any(1), visible.all(1)
assert (visible.sum(),strip.sum(),full.sum())==(638,259,64)
unlit = raw("blackOpaqueMip0")
lit = raw("bothOpaqueMip0")
assert np.array_equal(lit,raw("returnOpaqueMip0"))
assert np.array_equal(unlit,raw("blackAgainOpaqueMip0"))
assert np.array_equal(unlit,raw("sampleEndMip0"))
assert np.array_equal((lit!=unlit).any(1),strip)
original = np.stack([raw(f"sample32q{i}Mip0")*4 for i in range(4)],1)
original16 = np.stack([raw(f"sample16q{i}Mip0")*4 for i in range(4)],1)
assert (original[visible,3]==1).all()
emission = np.array(frame["surface"]["values"]["emissive"],dtype='f4')
def trunc(a):
    b = a.astype('f2')
    return np.where(b>a,np.nextafter(b,np.float16(-np.inf)),b).astype('f4')
assert np.array_equal(trunc(original),original16)
controls = [x for x in frame["passChecks"] if not x['unscoped']]
assert len(controls)==104 and not any(x["changed"] for x in controls)
assert (abs(raw("fields").reshape(-1,40)[:,32:36]-raw("without")).max(1)>gate).sum()==205
rows=[]
def score(label,x,y,exact=False):
    assert x.shape==y.shape
    d=abs(x-y).max(axis=-1)
    assert np.isfinite(d).all()
    row=[label,d.size,int(np.sum(d!=0)),int(np.sum(d>gate)),float(d.max()),float(d.mean())]
    print(*row)
    rows.append(row)
    if exact:assert not d.any()
def take(method,tag):
    dtype = "<f4" if method=="shader" else "<f2"
    return np.fromfile(out/(method+"-"+tag+".bin"),dtype).astype("f4").reshape(-1,4)
for method in ["native","truncate","shader"]:
    dark, on = [take(method,k) for k in ["dark","lit"]]
    assert np.array_equal(dark[:,3], visible.sum(1)/4)
    assert np.array_equal(on[:,3], dark[:,3])
    assert not dark[~strip].any() and not on[~strip].any()
    score(method+"_repeat",on,take(method,"repeat"),True)
    score(method+"_restore",dark,take(method,"restore"),True)
    score(method+"_unlit",dark[full],unlit[full])
    score(method+"_lit",on[full],lit[full])
    score(method+"_response",(on-dark)[full],(lit-unlit)[full])
    if method=="truncate":
        score("truncate_native_unlit",dark,take("native","dark"),True)
        score("truncate_native_lit",on,take("native","lit"),True)
    if method=="shader":
        score("shader_native_unlit_strip",dark[strip],take("native","dark")[strip])
        score("shader_native_lit_strip",on[strip],take("native","lit")[strip])
        sample=np.fromfile(out/"shader-samples.bin","<f4").reshape(-1,4,3)
        assert not sample[~visible].any()
        score("shader_unstored",sample[visible],original[visible,:3])
        score("shader_truncated",trunc(sample[visible]),original16[visible,:3])
        score("shader_unstored_strip",sample[strip].mean(1),(original[strip,:,:3]*visible[strip,:,None]).mean(1))
        # This CPU control keeps the original storage and resolve approximations.
        score("cpu_model_vs_shader_dark",trunc(sample[full]).mean(1).astype("f2").astype("f4"),dark[full,:3])
        score("cpu_model_vs_shader_lit",trunc(sample[full]+emission).mean(1).astype("f2").astype("f4"),on[full,:3])
with (out/"score.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator="\n")
    w.writerow(["case","values","changed","above_1_1024","peak","mean"])
    w.writerows(rows)
fingerprint=lambda file: hashlib.sha256(file.read_bytes()).hexdigest()
data={"inputs":{k:fingerprint(base/f"0-{k}.bin") for k in ("identity","blackOpaqueMip0","bothOpaqueMip0","sample32q0Mip0","sample32q1Mip0","sample32q2Mip0","sample32q3Mip0")},"outputs":{x.name:fingerprint(x) for x in sorted(out.glob("*.bin"))}}
data["shader_inputs"]={name:hashlib.sha256(base64.b64decode(frame["surface"][name]["bytes"])).hexdigest() for name in ["pmrem","shadow"]}
data["shader_inputs"]["uniforms"]=hashlib.sha256(json.dumps(frame["surface"]["values"],sort_keys=True).encode()).hexdigest()
data["shader_inputs"]["assembled_shader"]=fingerprint(out/"assembled.wgsl")
data["controls"]={"scoped":len(controls),"glass_values_changed":205,"full_pixels":int(full.sum()),"sample_count":int(visible.sum())}
(out/"evidence.json").write_text(json.dumps(data,indent=2)+"\n")
# Native and direct WGSL are the two candidates. Retain the rejected CPU resolve
# in the same file, with an explicit all-methods exit status for reproduction.
assert len(rows)==24
for label,n,changed,over,peak,mean in rows:
    if label.startswith("cpu_model_") and "--strict" not in sys.argv: continue
    assert not over and peak<=gate,label
