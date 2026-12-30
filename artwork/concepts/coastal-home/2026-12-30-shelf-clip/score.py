"""Score native draw ownership first, then use native masks to score all supported materials."""
import hashlib,json,sys
from pathlib import Path
import numpy as np
edge,run=map(Path,sys.argv[1:3])
p=edge/'trial/measurement/captures'
d=run/'rigged'
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
report={'input':{},'output':{}}
def native(name):
 file=p/('0-'+name+'.bin')
 report['input'][file.name]=sha(file)
 return np.fromfile(file,'<f4').reshape(-1,4)
def read(file,n=4):
 report['output'][file.relative_to(run).as_posix()]=sha(file)
 return np.fromfile(file,'<f4').reshape(-1,n)
def gpu(name,n=4):
 return read(d/('shader-'+name+'.bin'),n)
def delta(y,ref):
 assert y.shape==ref.shape and np.isfinite(y).all() and np.isfinite(ref).all()
 e=abs(y-ref).max(-1)
 return dict(n=int(e.size),failed=int((e>1/1024).sum()),peak=float(e.max()))
def split(k):
 return np.stack([native(f'sample{k}{i}Mip0')*4 for i in range(4)],axis=1)
def truncate(x):
 h=x.astype('f2')
 return np.where(h>x,np.nextafter(h,np.float16(-np.inf)),h).astype('f4')
for file in [p/'frames.json',edge/'assets.json',edge/'supported/table.json',edge/'supported/room.wgsl',run/'rig.json']:
 report['input'][file.name]=sha(file)
geometry=hashlib.sha256()
draws=json.loads((p/'frames.json').read_text())['data'][0]['draws']
for i,m in enumerate(draws):
 assert m['id']==i
 for kind in ('xyz','idx'):
  name='0-'+kind+str(i)+'.bin'
  geometry.update(name.encode())
  geometry.update(bytes.fromhex(sha(p/name)))
report['input']['combined_geometry']=geometry.hexdigest()
report['draw_records']=len(draws)
n=split('Ids')[:,:,0]-1
assert n.shape==(640*360,4)
report['slots']=int(n.size)
reports=report['ownership']={}
ids={}
for name in ['gl','standard','fold','row','distributed','difference','dot','fma','divide','animated','skin']:
 g=(gpu('identity') if name=='skin' else read(run/(name+'.bin')))*4-1
 assert n.shape==g.shape and np.array_equal(g,np.round(g))
 ids[name]=g
 count=int((g!=n).sum())
 reports[name]=dict(errors=count,examples=[dict(pixel=int(j),sample=int(k),gpu=int(g[j,k]),native=int(n[j,k])) for j,k in np.argwhere(g!=n)[:3]])
assert np.array_equal(gpu('identity'),gpu('check'))
assert np.array_equal(ids['standard'],ids['gl']) and not reports['skin']['errors'] and not reports['animated']['errors']
assert all(v['errors']>0 for k,v in reports.items() if k not in ('skin','animated'))
pose=json.loads((run/'pose.json').read_text())
for row in pose['stats']:
 row['visible']=int((n==row['id']).sum())
 if row['visible']:assert row['rebuilt']==row['source']
report['poses']=pose
table=json.loads((edge/'supported/table.json').read_text())
assert len(table)==12
key=np.array([-1]+[m['id'] for m in table])
shadowed=gpu('coverage')*4
assert np.array_equal(shadowed,gpu('again')*4) and np.array_equal(shadowed,np.round(shadowed)) and shadowed.min()>=0
available=np.isin(n,key[1:])
assert np.array_equal(key[shadowed.astype(int)],np.where(available,n,-1))
full=available.all(1)
raw=split('32q')[:,:,:3]
stored=split('16q')[:,:,:3]
assert np.array_equal(truncate(raw),stored)
pred=gpu('samples',12).reshape(-1,4,3)
before=ids['standard']!=n
assert available[before].all()
report['materials']={m['group']:delta(pred[n==m['id']],raw[n==m['id']]) for m in table}
checks=report['checks']={'raw':delta(pred[available],raw[available]),'stored':delta(truncate(pred[available]),stored[available]),'recovered':delta(pred[before],raw[before])}
for name,repeat,ref in [('dark','restore','black'),('lit','repeat','both')]:
 y=gpu(name)
 assert np.array_equal(y,gpu(repeat))
 assert np.array_equal(y[:,3],available.mean(1))
 checks[name]=delta(y[full],native(ref+'OpaqueMip0')[full])
assert all(not v['failed'] for v in checks.values())
print(json.dumps({k:v['errors'] for k,v in reports.items()}),checks)
out=Path(__file__).with_name('result.json')
if '--record' in sys.argv:out.write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
else:assert report==json.loads(out.read_text())
