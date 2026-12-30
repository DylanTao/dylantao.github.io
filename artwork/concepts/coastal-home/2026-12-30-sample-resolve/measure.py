"""Compare native WebGPU storage and an explicit toward-zero control."""
from pathlib import Path
import sys,numpy as np,csv,hashlib,json
base,out=map(Path,sys.argv[1:3])
def array(name):
    return np.fromfile(base/f"0-{name}.bin","<f4").reshape(-1,4)
d,z=array("blackOpaqueMip0"),array("bothOpaqueMip0")
assert np.array_equal(d,array("blackAgainOpaqueMip0"))
assert np.array_equal(z,array("returnOpaqueMip0"))
assert np.array_equal(d,array("control")) and np.array_equal(z,array("recon"))
rows=[]
def score(label,ref,x):
    assert ref.shape==x.shape and np.isfinite(x).all()
    r=np.max(abs(ref-x),axis=1)
    row=[label,len(r),np.sum(r>0),np.sum(r>1/1024),np.max(r),np.mean(r)]
    rows.append(row);print(*row)
for mode in ["native","truncate"]:
    def load(tag):
        return np.fromfile(out/(mode+'-'+tag+'.bin'),'<f2').astype('f4').reshape(-1,4)
    dark,lit=load('dark'),load('lit')
    for name,a,b in [('dark',d,dark),('lit',z,lit),('response',z-d,lit-dark),('repeat',lit,load('repeat')),('restore',dark,load('restore'))]:
        score(mode+"_"+name,a,b)
    if np.array_equal(d,dark) and np.array_equal(lit,load("repeat")) and np.array_equal(dark,load("restore")):
        # Preserve the earlier formula, replacing only storage and resolve.
        combined=array("blackMip0")
        rear=array("energyrear")
        direct=array("energynativeopaque")
        combined[:,:3]=combined[:,:3]+(lit[:,:3].astype("f8")-dark[:,:3]+rear[:,:3]-direct[:,:3])
        provided=np.fromfile(out/("0-"+mode+"Mip0.bin"),"<f4").reshape(-1,4)
        assert np.array_equal(combined,provided)
        half=combined.astype('f2').astype('f4')
        score(mode+"_background",array("bothMip0"),half)
        score(mode+"_previous_upload",array("combinedMip0").astype('f2').astype('f4'),half)
        if (out/(mode+'-glass.bin')).exists():
            terms=np.fromfile(out/(mode+'-glass.bin'),'<f4').reshape(-1,12)
            score(mode+"_glass",array("fields").reshape(-1,40)[:,32:36],terms[:,:4])
with (out/"metrics.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow("case pixels different over_1_1024 peak average".split());w.writerows(rows)


fingerprint=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
manifest=json.loads((base/"frames.json").read_text())
assert not manifest["errors"]
frame=manifest["data"][0]
inputs=[e for e in frame["passChecks"] if not e["unscoped"]]
assert len(inputs)==104 and not any(e["changed"] for e in inputs)
impact=np.max(abs(array("fields").reshape(-1,40)[:,32:36]-array("without")),axis=1)
hits=int(np.sum(impact>1/1024))
assert hits>=100
evidence={"sources":manifest["hashes"],"lamp":next(o["lamp"] for o in frame["draws"] if o["lamp"]),"camera":frame["crop"],"backend":frame["backend"],"changed":hits,"stableLevels":10*len(inputs)}
evidence["inputs"]={k:fingerprint(base/("0-"+k+".bin")) for k in ["membership","fields","control","recon","bothOpaqueMip0","blackOpaqueMip0",*[f"sample32q{i}Mip0" for i in range(4)]]}
def half_hash(a):
    return hashlib.sha256(a.astype("<f2").tobytes()).hexdigest()
evidence["references"]={"dark":half_hash(d),"lit":half_hash(z)}
evidence["outputs"]={k.stem:fingerprint(k) for k in out.glob("*.bin") if k.name.startswith(("native-","truncate-"))}
(out/"evidence.json").write_text(json.dumps(evidence,indent=2)+"\n")
assert len(rows)==16
for name,n,count,over,peak,mean in rows:
    assert not over and peak<=1/1024,name
    if not name.endswith(("_glass","_background")):
        assert not count,name
