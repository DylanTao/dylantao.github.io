"""Check all inputs that the two separate opaque-strip and glass trials share."""
import numpy as np
import json,sys,hashlib
from pathlib import Path
prior,out=map(Path,sys.argv[1:3])
x,y=[prior/d/'captures' for d in ['trial/measurement','opal']]
f,g=[json.loads((d/'frames.json').read_text())['data'][0] for d in (x,y)]
for k in ['crop','projCam','matrix','eye','fog','w','h','passChecks']:
    assert f[k]==g[k],k
for mat in ['wood','surface','brass','cloth','door','rail']:
    for k in f[mat]:
        if k=='shaders':continue
        a,b=f[mat][k],g[mat][k]
        if k=='values':
            assert not a.pop('ashChannel',0) and not b.pop('ashChannel',0)
        assert a==b,(mat,k)
for k in ['fields','without']+[f'{state}Mip{i}' for state in ['both','black'] for i in range(10)]:
    assert (x/f'0-{k}.bin').read_bytes()==(y/f'0-{k}.bin').read_bytes()
strip=np.fromfile(out/'delta.bin','<f4').reshape(-1,4).any(1)
assert int(strip.sum())==259
def ids(root):return (np.fromfile(root/'0-identity.bin','<f4').reshape(-1,4)[strip]*4-1).astype(int)
a,b=ids(x),ids(y)
records=[]
for i in np.unique(a):
    j,=np.unique(b[a==i])
    assert np.array_equal(a==i,b==j)
    A,B=f['draws'][i].copy(),g['draws'][j].copy()
    ai,bi=A.pop('id'),B.pop('id')
    assert A==B
    item=dict(object=A['object'],first=ai,second=bi,slots=int((a==i).sum()))
    for buf in ['idx','xyz']:
        value=(x/f'0-{buf}{ai}.bin').read_bytes()
        assert value==(y/f'0-{buf}{bi}.bin').read_bytes()
        item[buf]=hashlib.sha256(value).hexdigest()
    records.append(item)
assert len(records)==6
(out/'pair.json').write_text(json.dumps(records,indent=2)+'\n')
for k in ('inputs','controls','output'):
    assert json.loads((out/'proof.json').read_text())[k]==json.loads((out/'opal/proof.json').read_text())[k]
assert (out/'scores.csv').read_bytes()==(out/'opal/scores.csv').read_bytes()
print("Same strip coverage, six geometric inputs, camera, materials and optical records. Identical optical scores.")
