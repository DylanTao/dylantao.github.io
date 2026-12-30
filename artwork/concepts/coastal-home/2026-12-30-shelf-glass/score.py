"""Native lit values enter this scorer only."""
from pathlib import Path
import csv,hashlib,json,sys
import numpy as np
prior,out=map(Path,sys.argv[1:3])
src=prior/sys.argv[3]/'captures'
manifest=json.loads((src/'frames.json').read_text())
f,=manifest['data']
assert not manifest['errors']
checks=[c for c in f['passChecks'] if not c['unscoped']]
assert len(checks)==104 and all(not c['changed'] for c in checks)
gate=1/1024
def read(folder,n,k=4):
    a=np.fromfile(folder/(n+'.bin'),'<f4').reshape(-1,k)
    assert np.isfinite(a).all()
    return a
gl=lambda n,k=4:read(src,'0-'+n,k)
wg=lambda n,k=4:read(out,n,k)
controls={}
for a,b in [('full','both'),('full','return'),('full','after'),('full','restored'),('dark','blackAgain'),('fullZ','darkZ')]:
    for suffix in (['','Z'] if a!='fullZ' else ['']):
        x,y=gl(a+suffix),gl(b+suffix)
        controls[a+'_'+b+suffix]=[int((x!=y).sum()),float(np.max(abs(x-y)))]
for a,b in [('both','return'),('black','blackAgain')]:
    for i in range(10):
        for j in ['Mip','OpaqueMip']:
            assert (src/f"0-{a}{j}{i}.bin").read_bytes()==(src/f"0-{b}{j}{i}.bin").read_bytes()
fields=gl('fields',40)
ordered=lambda v:v[np.lexsort(v[:,:3].T)]
assert np.array_equal(ordered(fields),ordered(gl('repeatFields',40)))
assert np.array_equal(fields[:,4:32],wg('fields',40)[:,4:32])
assert not wg('fields',40)[:,:4].any() and not wg('fields',40)[:,32:].any()
on,off=fields[:,32:36],gl('without')
a,b,c=[wg('rebuilt'+key,12)[:,:4] for key in ('on','off','flat')]
strip=(wg('delta')!=0).any(1)
assert strip.sum()==259 and np.array_equal(strip,(gl('bothOpaqueMip0')!=gl('blackOpaqueMip0')).any(1))
for name in ('both','black'):
    assert np.array_equal(gl(name+'OpaqueMip0')[strip],gl(name+'Mip0')[strip])
rows=[]
def score(name,x,y):
    e=np.max(abs(x-y),axis=1)
    rows.append((name,len(e),int((e>0).sum()),int((e>gate).sum()),float(e.max()),float(e.mean())))
    print(*rows[-1])
    return e
impact=score('native_change',on,off)
assert int((impact>gate).sum())>=100
score('no_rear',on,c)
for control,key in [('both','on'),('black','off')]:
    src_image=gl(control+'Mip0')
    trial=wg(key+'Mip0')
    score('strip_'+key,src_image[strip],trial[strip])
    score('map_'+key,src_image,trial)
    score('uploaded_'+key,src_image,trial.astype('f2').astype('f4'))
score('glass_on',on,a)
score('glass_off',off,b)
score('response',on-off,a-b)
for i in np.unique(fields[:,0]):
    sel=fields[:,0]==i
    score('glass_'+str(int(i)),on[sel],a[sel])
with (out/'scores.csv').open('w',newline='') as fh:
    w=csv.writer(fh,lineterminator='\n')
    w.writerow(('test','samples','different','over_1_1024','peak','mean'))
    w.writerows(rows)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
info=dict(capture=sys.argv[3],controls_exact=controls,checks=len(checks),cache=json.loads((prior/'probes.json').read_text())['signature'],eye=f['eye'],crop=f['crop'],
          inputs={k:sha(prior/'results'/('shader-'+k+'.bin')) for k in ('dark','lit','repeat','restore')},
          controls={k:sha(src/('0-'+k+'.bin')) for k in ('fields','without','bothMip0','blackMip0')},
          output={p.name:sha(p) for p in sorted(out.glob('*.bin'))})
(out/'proof.json').write_text(json.dumps(info,indent=2)+'\n')
if any(x[0] for x in controls.values()):raise SystemExit('Nonidentical instrumentation control')
if any(x[3] for x in rows[2:]):raise SystemExit('Strict optical check exceeded')
