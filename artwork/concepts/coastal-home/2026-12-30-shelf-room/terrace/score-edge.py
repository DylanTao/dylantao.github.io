"""Compare against the native captures from this run. Fail on any visible substitution."""
from pathlib import Path
import sys, json
import numpy as np
root=Path(sys.argv[1])
p=root/'trial/measurement/captures'
q=root/'supported'
table=json.loads((q/'table.json').read_text())
assert len(table)==12
def load(folder,fn,n=4):
    out=np.fromfile(folder/(fn+'.bin'),'<f4').reshape(-1,n)
    assert np.isfinite(out).all()
    return out
def reference(name):
    return load(p,'0-'+name)
def gpu(name,n=4):
    return load(q,'shader-'+name,n)
def split(kind):
    return np.stack([reference(f'sample{kind}{i}Mip0')*4 for i in range(4)],axis=1)
def truncate(x):
    t=x.astype('f2')
    return np.where(t>x,np.nextafter(t,np.float16(-np.inf)),t).astype('f4')
ids=np.array([-1]+[m['id'] for m in table])
native=split('Ids')[:,:,0]-1
sel=np.where(np.isin(native,ids[1:]),native,-1)
raw=split('32q')[:,:,:3]
stored=split('16q')[:,:,:3]
assert np.array_equal(truncate(raw),stored)
slots=gpu('coverage')*4
assert np.array_equal(slots,gpu('again')*4) and np.array_equal(slots,np.round(slots)) and slots.min()>=0
draw=ids[slots.astype(int)]
assert draw.shape==(640*360,4)
diff=np.argwhere(draw!=sel)
mask=draw>=0
complete=mask.all(1)
pred=gpu('samples',12).reshape(-1,4,3)
result={'owners':int(draw.size),'different':len(diff),'substitutions':int(np.count_nonzero((draw!=sel)&mask)),'emitted':int(mask.sum()),'complete':int(complete.sum()),'different_slots':diff[:8].tolist()}
def compare(label,pred,truth):
    delta=abs(pred-truth).max(-1)
    return dict(n=int(delta.size),maximum=float(delta.max()),failed=int((delta>1/1024).sum()))
for material in table:
    g=material['group']
    hits=draw==material['id']
    result[g]=compare(g,pred[hits],raw[hits])
result['raw']=compare('raw',pred[mask],raw[mask])
result['stored']=compare('stored',truncate(pred[mask]),stored[mask])
for name,repeat,ref in [('dark','restore','black'),('lit','repeat','both')]:
    frame=gpu(name)
    assert np.array_equal(frame,gpu(repeat))
    assert np.array_equal(frame[:,3],mask.mean(1))
    result[name]=compare(name,frame[complete],reference(ref+'OpaqueMip0')[complete])
print(json.dumps(result,indent=2))
assert result['deck']['n']>0
assert not result['substitutions'] and not any(v['failed'] for v in result.values() if isinstance(v,dict))
if '--strict' in sys.argv:assert len(diff)==0
