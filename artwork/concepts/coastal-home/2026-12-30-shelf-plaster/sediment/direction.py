"""Compare both derivative conventions to the same native sample planes."""
import numpy as np
from pathlib import Path
import sys,json,hashlib
p,run=map(Path,sys.argv[1:3])
def plane(k):
    return 4*np.stack([np.fromfile(p/f'0-sample{k}{i}Mip0.bin','<f4').reshape(-1,4) for i in range(4)],axis=1)
ids=plane('Ids')[:,:,0]-1
ref=plane('32q')[:,:,:3]
def stats(sub):
    blob=(run/sub/'shader-samples.bin').read_bytes()
    x=np.frombuffer(blob,'<f4').reshape(-1,4,3)
    assert np.isfinite(x).all()
    peak=abs(x-ref).max(axis=2)
    return x,dict(sha256=hashlib.sha256(blob).hexdigest(),scores=[dict(id=k,n=int((ids==k).sum()),peak=float(peak[ids==k].max()),failed=int((peak[ids==k]>1/1024).sum())) for k in (97,146,147)])
base,a=stats('rigged')
flip,b=stats('flip')
result=dict(original=a,swapped=b,changed=int((base!=flip).any(axis=2).sum()))
print(json.dumps(result,indent=2))
