"""Audit the five diagnostic fields against the current native draw. All water, no edge exclusions."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
import lattice
stem,tag,size=sys.argv[1:]
size=int(size)
root=Path(tag)
native=Path(stem+"-ocean-gl")/f"native{size}"
original=Path(stem+"-ocean-check")/f"normal{size}"
gl=native.parent/f"taps{size}"
h,w=size*360,size*640
read=lambda p:json.loads(p.read_bytes())
records={folder:read(folder/f) for folder,f in [(native,'inputs.json'),(gl,'inputs.json'),(original,'run.json'),(root,'run.json')]}
def get(folder,i,name,dtype='<f4'):
    b=(folder/f'{i}-{name}').read_bytes()
    table=records[folder]
    info=(table['assets'] if 'assets' in table else table['hashes'])[f'{i}-{name}']
    assert hashlib.sha256(b).hexdigest()==(info if isinstance(info,str) else info['hash'])
    return np.frombuffer(b,dtype)
for i in range(1,7):
    ids=get(root,i,'gpu-id','u1')
    native_ids=get(gl,i,'gl-id','u1')
    assert np.array_equal(np.where(native_ids==0,15,native_ids),ids)
    assert np.array_equal(ids,get(original,i,'gpu-id','u1'))
    assert np.array_equal(get(gl,i,'gl-depth'),get(root,i,'gpu-depth'))
    assert np.array_equal(get(gl,i,'gl-lit'),get(native,i,'gl-lit'))
    mask=ids==12
    data=get(root,i,'gpu-taps').reshape(-1,5,4)
    assert data.shape[0]==mask.sum() and np.isfinite(data).all()
    init=get(original,i,'gpu-light').reshape(-1,4)[mask,:3]
    got=get(root,i,'gpu-light').reshape(-1,4)[mask,:3]
    ref=get(native,i,'gl-normal').reshape(-1,4)[mask,:3]
    assert np.array_equal(init,got)
    misses=np.abs(init-ref).max(1)>1/1024
    note={'pose':i,'over':int(misses.sum())}
    for j,k in enumerate(['world','coord','swash','surf','ripple']):
        stored=get(gl,i,'gl-'+k).reshape(-1,4)[mask]
        delta=np.abs(data[:,j]-stored)
        assert np.isfinite(delta).all()
        note[k]={'peak':delta.max(0).tolist(),'changed':(delta!=0).sum(0).tolist(),'missChanged':(delta[misses]!=0).sum(0).tolist()}
    note['lattice']=lattice.assess(records[gl]['frames'][i]['water']['uniforms'],stored,data[:,4],data[:,1])
    print(json.dumps(note))
