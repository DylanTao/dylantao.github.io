"""Native ID and shader checks against the wider room. No color-dependent eligibility."""
from pathlib import Path
import sys,json,hashlib
import numpy as np
edge,work=map(Path,sys.argv[1:3])
p=edge/'trial/measurement/captures'
table=json.loads((work/'supported/table.json').read_text())
old=json.loads((edge/'supported/table.json').read_text())
assert len(old)==12 and len(table)==15
d=work/'rigged'
def read(f,n=4):return np.fromfile(f,'<f4').reshape(-1,n)
def gpu(s,n=4):return read(d/('shader-'+s+'.bin'),n)
def native(s):return read(p/('0-'+s+'.bin'))
def split(s):return 4*np.stack([native(f'sample{s}{i}Mip0') for i in range(4)],axis=1)
def truncate(x):
 h=x.astype('f2')
 return np.where(h>x,np.nextafter(h,np.float16(-np.inf)),h).astype('f4')
def compare(x,y):
 assert x.shape==y.shape and np.isfinite(x).all()
 delta=abs(x-y).max(-1)
 return dict(n=delta.size,peak=float(delta.max(initial=0)),failed=int((delta>1/1024).sum()))
n=split('Ids')[:,:,0]-1
assert n.shape==(640*360,4)
assert np.array_equal(gpu('identity'),gpu('check')) and np.array_equal(gpu('identity')*4-1,n)
x,y=gpu('x')*4,gpu('y')*4
assert np.array_equal(x,np.round(x)) and np.array_equal(y,np.round(y))
ids=np.array([-1]+[t['id'] for t in table])
oldmask=np.isin(n,[t['id'] for t in old])
supported=np.isin(n,ids[1:])
# Source rect [1216,2048) x [1280,1792). Taps -2,-1,0,1 and one more texel on each side.
valid=(x-3>=1216)&(x+2<2048)&(y-3>=1280)&(y+2<1792)
mask=supported&valid
assert mask[oldmask].all()
full=mask.all(1)
cov=gpu('coverage')*4
assert np.array_equal(cov,gpu('again')*4) and np.array_equal(cov,np.round(cov))
assert np.array_equal(ids[cov.astype(int)],np.where(mask,n,-1))
raw=split('32q')[:,:,:3]; stored=split('16q')[:,:,:3]
assert np.array_equal(truncate(raw),stored)
pred=gpu('samples',12).reshape(-1,4,3)
assert (pred[~mask]==0).all()
checks={'raw':compare(pred[mask],raw[mask]),'stored':compare(truncate(pred[mask]),stored[mask])}
out={'slots':int(n.size),'partial_coverage':int((supported&~valid).sum()),'prior_slots':int(oldmask.sum()),'prior_pixels':int(oldmask.all(1).sum()),'checks':checks,'new':{}}
for m in table:
 k=m['id'];sel=n==k
 if m['group'] in ('cut','paving','honed'):
  hit=sel&mask
  r=out['new'][m['group']]={'total':int(sel.sum()),'x':[int(x[sel].min()),int(x[sel].max())],'y':[int(y[sel].min()),int(y[sel].max())],'sample':compare(pred[hit],raw[hit]),'stored':compare(truncate(pred[hit]),stored[hit])}
  print(m['group'],r)
for name,repeat,key in [('dark','restore','black'),('lit','repeat','both')]:
 a=gpu(name)
 assert np.array_equal(a,gpu(repeat)) and np.array_equal(a[:,3],mask.mean(1))
 ref=native(key+'OpaqueMip0')
 checks[name]=compare(a[full],ref[full])
 checks[name+'_prior']=compare(a[oldmask.all(1)],ref[oldmask.all(1)])
unbounded=gpu('unbounded')
out['missing_shadow_sentinels']=int((unbounded[:,:3].max(1)>1000).sum())
assert out['missing_shadow_sentinels']>0
print(checks,'old',out['prior_slots'],out['prior_pixels'],'sentinels',out['missing_shadow_sentinels'])
out['output']={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(d.glob('shader-*.bin'))}
out['sources']={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in [work/'assets.json',work/'preflight.json',work/'supported/room.wgsl',p/'frames.json',work/'rig.json']}
report=Path(__file__).with_name('result.json')
if '--record' in sys.argv:report.write_text(json.dumps(out,indent=2,allow_nan=False)+'\n')
else:assert json.loads(report.read_text())==out
if '--strict' in sys.argv:assert not any(c['failed'] for c in checks.values())
