"""Coverage is exact. Compare independent geometry and transmitted channels."""
import csv,hashlib,json,sys
from pathlib import Path
import numpy as np
p,out=map(Path,sys.argv[1:3])
meta=json.loads((p/'frames.json').read_text())
assert not meta['errors']
frame,=meta['data']
assert frame['w']==640 and frame['h']==360
checks=[c for c in frame['passChecks'] if not c['unscoped']]
assert len(checks)==104 and not any(c['changed'] for c in checks)
f=np.fromfile(p/'0-fields.bin','<f4').reshape(-1,40)
orig=np.fromfile(p/'0-repeatFields.bin','<f4').reshape(-1,40)
ordered=lambda x:x[np.lexsort(x[:,:3].T)]
assert np.array_equal(ordered(f),ordered(orig)) and len(f)==1718
g=np.fromfile(out/'fields.bin','<f4').reshape(-1,40)
backs=np.array(json.loads((out/'backs/raster.json').read_text()),dtype='<f4')
assert np.array_equal(g[:,:3],f[:,:3])
assert np.array_equal(backs[:,:3],f[:,:3])
assert np.count_nonzero(g[:,32:])==0
on=f[:,32:36]
off=np.fromfile(p/'0-without.bin','<f4').reshape(-1,4)
a,b,c=[np.fromfile(out/('rebuilt'+key+'.bin'),'<f4').reshape(-1,12)[:,:4] for key in ['on','off','flat']]
rows=[]
def score(name,x,y):
    assert x.shape==y.shape
    e=abs(x-y).max(axis=1)
    assert np.isfinite(e).all()
    rows.append((name,len(x),int((e>0).sum()),int((e>1/1024).sum()),float(e.max()),float(e.mean())))
    print(*rows[-1])
score('native_change',on,off)
score('no_rear',on,c)
score('backs_position',f[:,4:7],backs[:,3:6])
score('backs_normal',f[:,8:11],backs[:,6:9])
for name,i,j in [('address',0,3),('position',4,8),('normal',8,11),('roughness',11,12),('view',12,15),('material',15,32)]:
    score(name,f[:,i:j],g[:,i:j])
score('lit',on,a)
score('dark',off,b)
score('response',on-off,a-b)
sha=lambda file:hashlib.sha256(file.read_bytes()).hexdigest()
records=[]
for i,m in enumerate(frame['objects']):
    matched=[d for d in frame['draws'] if d['name']==m['material']]
    item=dict(material=m['material'],records=int((g[:,0]==i).sum()),reference=m['coverage'])
    assert item['records']==item['reference']
    if matched:
        d,=matched
        item['draw']=d['id']
        for key in ['xyz','idx','normal']:
            item[key]=sha(p/f"0-{key}{d['id']}.bin")
        item['face']=m['side']
    else:assert not m['coverage']
    records.append(item)
info=dict(objects=records,checks=len(checks),inputs={k:sha(out/(k+'Mip0.bin')) for k in ('on','off','flat')},
          replay={k:sha(out/k) for k in ['raster.json','fields.bin','rebuilton.bin','rebuiltoff.bin','rebuiltflat.bin','backs/raster.json']})
(out/'evidence.json').write_text(json.dumps(info,indent=2)+'\n')
with (out/'metrics.csv').open('w',newline='') as fh:
    writer=csv.writer(fh,lineterminator='\n')
    writer.writerow(('check','count','different','over_1_1024','peak','mean'))
    writer.writerows(rows)
assert rows[0][3]>=100 and rows[1][3]>0
assert not any(row[3] for row in rows[4:])
