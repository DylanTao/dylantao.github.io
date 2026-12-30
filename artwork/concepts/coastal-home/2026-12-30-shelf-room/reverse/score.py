"""Full-frame draw ID and emission tests for the reversed-Z replay."""
from pathlib import Path
import hashlib,json,sys
import numpy as np
cross,room,run=map(Path,sys.argv[1:4])
p=cross/'trial/measurement/captures'
gate=1/1024
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def data(f):
 return np.fromfile(f,'<f4').reshape(-1,4)
def raw(tag):
 return data(p/('0-'+tag+'.bin'))
def image(d,k):
 return data(d/('shader-'+k+'.bin'))
f=json.loads((p/'frames.json').read_text())['data'][0]
assert (f['w'],f['h'])==(640,360)
n=4*np.stack([raw(f'sampleIds{i}Mip0')[:,0] for i in range(4)],1)-1
assert n.shape==(230400,4)
def rgb(tag):
 return 4*np.stack([raw(f'sample{tag}q{i}Mip0')[:,:3] for i in range(4)],1)
def truncate(a):
 half=a.astype('f2')
 return np.where(half>a,np.nextafter(half,np.float16(-np.inf)),half).astype('f4')
native,stored=rgb(32),rgb(16)
assert np.array_equal(truncate(native),stored)
def compare(pred,ref):
 assert pred.shape==ref.shape and np.isfinite(pred).all() and np.isfinite(ref).all()
 delta=abs(pred-ref).max(-1)
 return dict(slots=int(len(delta)),failed=int((delta>gate).sum()),max=float(delta.max()))
table=json.loads((room/'supported/table.json').read_text())
ids=np.array([-1]+[m['id'] for m in table])
material=np.isin(n,ids[1:])
full=material.all(1)
original=raw('identity')*4-1
old=original!=n
assert old.sum()==2
out=dict(input={},ids={},shading={})
def names(i):
 return 'none' if i<0 else f['draws'][i]['object']
for k in ['frames.json',*[f'0-sampleIds{i}Mip0.bin' for i in range(4)],'0-identity.bin','0-blackOpaqueMip0.bin','0-bothOpaqueMip0.bin',*[f'0-sample{fmt}q{i}Mip0.bin' for i in range(4) for fmt in (16,32)]]:
 out['input'][k]=sha(p/k)
previous=None
for tag in ['forward','float','reverse','direct']:
 d=run/tag
 g=image(d,'identity')*4-1
 assert np.array_equal(g,image(d,'check')*4-1) and g.shape==n.shape and np.array_equal(g,np.round(g))
 if tag=='forward':assert np.array_equal(g,original)
 err=n!=g
 selected=np.isin(g,ids[1:])
 pairs,count=np.unique(np.stack([n[err],g[err]],1).astype(int),axis=0,return_counts=True)
 issues=[dict(native=names(a),gpu=names(b),samples=int(c)) for (a,b),c in zip(pairs,count)]
 o=out['ids'][tag]=dict(total=int(g.size),changed=int(err.sum()),old_misses_remaining=int((old&err).sum()),new_errors=int((~old&err).sum()),supported_changed=int((err&(selected|material)).sum()),groups=issues,hash=sha(d/'shader-identity.bin'))
 print(tag,o['changed'],o['old_misses_remaining'],o['supported_changed'])
 if tag not in ['forward','reverse']:continue
 # Slots remain in original order. Recover the unique draw, instance and primitive.
 low=image(d,'lo')*4
 high=image(d,'hi')*4
 assert np.array_equal(low,np.round(low)) and np.array_equal(high,np.round(high))
 primitive=(low+high*2048).astype(int)
 first=np.array([1]+[z['count']*z['instances']//3 for z in f['draws']]).cumsum()
 assert primitive.max()<first[-1] and primitive.min()>=0
 decoded=np.searchsorted(first,primitive,side='right')-1
 assert np.array_equal(decoded,g)
 o['primitive_files']={i:sha(d/('shader-'+i+'.bin')) for i in ('lo','hi')}
 trial=room/'supported' if tag=='forward' else d
 k=image(trial,'coverage')*4
 assert np.array_equal(k,image(trial,'again')*4) and np.array_equal(k,np.round(k))
 assert np.array_equal(ids[k.astype(int)],np.where(selected,g,-1))
 pred=np.fromfile(trial/'shader-samples.bin','<f4').reshape(-1,4,3)
 assert np.all(pred[~selected]==0)
 s=out['shading'][tag]=dict(samples=compare(pred[material],native[material]),stored=compare(truncate(pred[material]),stored[material]),old_misses=compare(pred[old],native[old]))
 if tag=='forward': previous=primitive.copy()
 else:
  diff=primitive!=previous
  shade_error=material&(np.max(abs(pred-native),axis=-1)>gate)
  spatial=out['faces']=dict(changed=int(diff.sum()),same_draw=int((diff&(g==original)).sum()),unexplained=int((shade_error&~diff).sum()),failed_same_draw=int((shade_error&diff&(g==original)).sum()),by_group={m['group']:int(((n==m['id'])&shade_error).sum()) for m in table})
  print(spatial)
 for name,repeat,ref in [('dark','restore','black'),('lit','repeat','both')]:
  y=image(trial,name)
  assert np.array_equal(y,image(trial,repeat)) and np.array_equal(y[:,3],selected.mean(1))
  s[name]=compare(y[full],raw(ref+'OpaqueMip0')[full])
 print(tag,s)
 s['hashes']={k.name:sha(k) for k in sorted(trial.glob('shader-*.bin'))}
s=json.dumps(out,indent=2,allow_nan=False)
if '--record' in sys.argv:Path(__file__).with_name('result.json').write_text(s+'\n')
else:assert out==json.loads(Path(__file__).with_name('result.json').read_text())
if '--strict' in sys.argv and (out['ids']['reverse']['changed'] or any(out['shading']['reverse'][k]['failed'] for k in ('samples','stored','dark','lit'))):raise SystemExit('Reversed depth rejected')
