"""Keep compact control outputs alongside the fresh measurement."""
from pathlib import Path
import shutil,sys,json,hashlib
import numpy as np
cold,early,hot,out=map(Path,sys.argv[1:5])
out.mkdir(exist_ok=True,parents=True)
evidence={}
def read(directory,name):
    return np.fromfile(directory/f"0-{name}.bin","<f4")
def digest(a):
    return hashlib.sha256(a.tobytes()).hexdigest()
for source,prefix in [(cold,"startup-"),(early,"short-"),(hot,"")]:
    m=json.loads((source/'frames.json').read_text())
    assert len(m['data'])==1 and not m["errors"]
    frame=m['data'][0]
    summary={k:frame[k] for k in ["frame","seconds","eye","focus","crop","matrix","projCam","objects","backend","records","textureFormat"]}
    summary['sha256']=m['hashes']
    summary['passes']=[{k:v[k] for k in ('step','changed','n','peak') if k in v} for v in frame.get('preflight',[])]
    if frame.get('preflight'):
        summary['initial']=digest(read(source,'startup0'))
    def probes(name):
        a=read(source,name).reshape(-1,40)
        return a[np.argsort(a[:,0],kind='stable')]
    summary['samples']=[digest(probes(key)) for key in ['fields','repeatFields']]
    summary['background']=[digest(read(source,p+"Mip0")) for p in ["both","noRefracted","return"]]
    summary['full']=[digest(read(source,p)) for p in ["full","after","both","return","restored"]]
    summary['early']=[c for c in frame["passChecks"] if not c["unscoped"] and c["changed"]][:1]
    evidence[prefix.rstrip('-') or 'settled']=summary
    for name in ["inputs.csv","summary.csv"]:
        shutil.copyfile(source/name,out/(prefix+name))
(out/"capture.json").write_text(json.dumps(evidence,separators=(",",":"))+"\n")
