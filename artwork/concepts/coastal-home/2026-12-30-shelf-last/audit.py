"""Compare captured wood intermediates and preserve every adverse variant."""
import json,sys,hashlib
from pathlib import Path
import numpy as np
a,b,out=map(Path,sys.argv[1:4])
f,g=[json.loads((d/'frames.json').read_text())['data'][0] for d in [a,b]]
assert all(f[k]==g[k] for k in ['eye','crop','projCam','surface','passChecks'])
assert dict(f['wood']['values'],ashChannel=0)==g['wood']['values']
assert all(f['wood'][k]==g['wood'][k] for k in ['attrs','bindings'])
for key in ['0-sample32q*.bin','0-sample16q*.bin','0-*OpaqueMip0.bin','0-full.bin']:
    files=list(b.glob(key))
    assert files and all((a/d.name).read_bytes()==d.read_bytes() for d in files)
def read(root,s):return np.fromfile(root/('0-'+s+'.bin'),'<f4').reshape(-1,4)
def rows(root,f):
    ids=4*read(root,'identity')-1
    wood,=[i for i,d in enumerate(f['draws']) if d['object']=='core_private_bar__honey_ash']
    lamp,=[i for i,d in enumerate(f['draws']) if d['lamp']]
    strip=(ids==lamp).any(1)
    return strip,(ids==wood)&strip[:,None]
strip,sel=rows(a,f)
assert sel.sum()==367 and all(np.array_equal(x,y) for x,y in zip((strip,sel),rows(b,g)))
gl=np.stack([np.stack([4*read(b,f'sampleAsh{k}q{q}Mip0') for q in range(4)],axis=1) for k in [1,2,3,4]],axis=2)[sel]
wg=np.fromfile(out/'diagnostics/shader-samples.bin','<f4').reshape(-1,4,5,3)[sel]
terms=['position','normal','dx_dy_height','line_irradiance','pigment']
reference=[gl[:,0,:3],gl[:,1,:3],np.stack([gl[:,2,0],gl[:,2,1],gl[:,1,3]],axis=1),gl[:,3,:3],gl[:,0,3,None]]
maxerr={}
for k,y in enumerate(reference):
    x=wg[:,k,:y.shape[-1]]
    maxerr[terms[k]]=abs(x-y).max(1)
gate=1/1024
native=np.stack([read(a,f'sample32q{i}Mip0')[:,:3]*4 for i in range(4)],1)
checks={}
def prediction(folder):
    return np.fromfile(out/folder/'shader-samples.bin','<f4').reshape(-1,4,3)
for variant in ['sheen','tangent','blend','norm','divide','local']:
    p=prediction(variant)
    e=abs(p-native).max(2)
    checks[variant]=dict(wood_peak=float(e[sel].max()),wood_over=int((e[sel]>gate).sum()),all_peak=float(e[strip].max()),all_over=int((e[strip]>gate).sum()),sha256=hashlib.sha256(p.tobytes()).hexdigest())
u=f['wood']['values']
delta=prediction('sheen')[sel]-native[sel]
bad=abs(delta).max(1)>gate
assert bad.sum()==2
def maxima(d,mask):
    return {k:float(z[mask].max()) for k,z in d.items()}
line_error=(wg[:,3]-reference[3])*reference[4]*u['diffuse']/np.pi
residual=abs(line_error-delta).max(1)
def condition(position,normal):
    n=normal@np.reshape(u['viewMatrix'],(4,4)).T[:3,:3]
    n=n/np.linalg.norm(n)
    l,r=[np.array(u['installLine'+k+'[0]'][17])-position for k in ['A','B']]
    lo,hi=n@l,n@r
    assert lo<0<hi
    l=l+(r-l)*(lo/(lo-hi))
    d=r-l
    s=4*(d@d)*(l@l)
    t=(2*(l@d))**2
    return dict(fourAC=s,B_squared=t,difference_fraction=(s-t)/s)
report=dict(coverage=int(sel.sum()),max_all=maxima(maxerr,sel[sel]),max_failed=maxima(maxerr,bad),
    failing=np.argwhere(sel)[bad].tolist(),predicted_diffuse_error=float(abs(line_error[bad]).max()),
    unexplained_peak_failed=float(residual[bad].max()),unexplained_peak_all=float(residual.max()),
    line_17=condition(reference[0][bad][0],reference[1][bad][0]),tests=checks,
    diagnostic_wgsl=hashlib.sha256(wg.tobytes()).hexdigest(),diagnostic_glsl=hashlib.sha256(gl.tobytes()).hexdigest())
(out/'wood.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report['max_failed']),report['unexplained_peak_failed'])
