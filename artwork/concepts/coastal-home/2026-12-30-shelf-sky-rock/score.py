"""Native ID and shader checks against the wider room. No color-dependent eligibility."""
from pathlib import Path
import sys,json,hashlib
import numpy as np
edge,work,rock=map(Path,sys.argv[1:4])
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
previous=rock/'work/rigged'
x,y=[read(previous/('shader-'+k+'.bin'))*4 for k in ('x','y')]
assert np.array_equal(gpu('identity'),read(previous/'shader-identity.bin'))
assert np.array_equal(gpu('coverage'),read(previous/'shader-coverage.bin'))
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
before=read(previous/'shader-samples.bin',12).reshape(-1,4,3)
out['baseline']=compare(before[mask],raw[mask])
stable=np.isin(n,[m['id'] for m in table if m['group'] not in ('cut','paving')])
assert stable.sum()==660542 and stable.all(1).sum()==164072
checks['retained']=compare(pred[stable],raw[stable])
assert np.array_equal(pred[stable],before[stable])
for label in ['dark','lit']:
 assert np.array_equal(gpu(label)[stable.all(1)],read(previous/('shader-'+label+'.bin'))[stable.all(1)])
stable_dir=rock/'confirmed/rigged'
stable_pred=read(stable_dir/'shader-samples.bin',12).reshape(-1,4,3)
assert np.array_equal(pred[stable],stable_pred[stable])
for label in ('dark','lit'):
 assert np.array_equal(gpu(label)[stable.all(1)],read(stable_dir/('shader-'+label+'.bin'))[stable.all(1)])
f=json.loads((p/'frames.json').read_text())['data'][0]
ints={k:v['values']['envMapIntensity'] for k,v in f.items() if isinstance(v,dict) and 'values' in v}
assert len(ints)==6 and len(set(ints.values()))==1
out['intensity']=ints
before=json.loads((rock/'work/assets.json').read_text())
after=json.loads((work/'assets.json').read_text())
for key in ['cut','paving']:
 assert before[key]['values']['envMapIntensity']==.7
 before[key]['values']['envMapIntensity']=ints['wood']
assert before==after
out['full_input_upper_bound']={'slots':int(supported.sum()),'pixels':int(supported.all(1).sum())}
out['old_complete']=int(stable.all(1).sum())
out['boundary']={}
for m in ('cut','paving'):
 k=next(a['id'] for a in table if a['group']==m)
 hit=(n==k)&mask
 error=hit&(np.max(abs(pred-raw),axis=2)>1/1024)
 out['boundary'][m]=dict(failed_slots=int(error.sum()),failed_near_left=int((error&(x<=1220)).sum()))
print(checks)
out['output']={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(d.glob('shader-*.bin'))}
out['implementation']={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(d.glob('*.cjs')) if f.stem in ('independent','identity','samples','coverage')}
out['sources']={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in [work/'assets.json',work/'preflight.json',work/'supported/room.wgsl',p/'frames.json',work/'rig.json']}
report=Path(__file__).with_name(work.name+'.json')
if '--record' in sys.argv:report.write_text(json.dumps(out,indent=2,allow_nan=False)+'\n')
else:assert json.loads(report.read_text())==out
if '--strict' in sys.argv:assert not any(c['failed'] for c in checks.values())
