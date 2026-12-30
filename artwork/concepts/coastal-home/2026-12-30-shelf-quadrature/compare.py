"""No measured output enters either irradiance implementation."""
import json,sys
from pathlib import Path
import numpy as np
root=Path(sys.argv[1])
data=json.loads((root/'slots.json').read_text())
quad=json.loads((root/'reference.json').read_text())
assert quad['count']==len(data['slots']) and quad['largest_line_delta']<1e-24
gate=1/1024
def closed(p,n,a,b,robust):
    cast=p.dtype.type
    zero=cast(0)
    u,v=a-p,b-p
    x,y=np.dot(n,u),np.dot(n,v)
    if max(x,y)<=zero:return zero
    d=b-a
    fraction=cast(1)
    # At a clipped endpoint the projected cosine is exactly zero.
    if x<zero or y<zero:
        cut=(y*u-x*v)/(y-x)
        if x<zero:
            u,fraction,x=cut,y/(y-x),zero
        else:
            v,fraction,y=cut,x/(x-y),zero
    q0,q1=np.linalg.norm(u),np.linalg.norm(v)
    if min(q0,q1)<=zero:raise ValueError('endpoint singularity')
    c=np.dot(u,v)
    if robust and c<zero:
        # Cross the unclipped ray with the full segment before shrinking it.
        # This avoids subtracting two almost equal squared lengths.
        cp=np.cross(a-p,d)*fraction
        denom=np.dot(cp,cp)/(q0*q1-c)
    else:
        denom=q0*q1+c
    if denom<=zero:return cast(np.nan)
    return fraction*np.linalg.norm(d)*(x/q0+y/q1)/denom
def model(p,nv,dtype,robust):
    v=nv.astype(dtype)
    matrix=np.array(data['view'],dtype=dtype)
    n=v@matrix
    n/=np.linalg.norm(n)
    total=np.zeros(3,dtype=dtype)
    for a,b,c in np.array(data['lights'],dtype=dtype):
        total+=closed(p.astype(dtype),n,a,b,robust)*c
    return total
values={}
for j,(k,addresses) in enumerate(data['slots'].items()):
    x=np.frombuffer(bytes.fromhex(k),'<f4')
    p=x[:3]
    for pos,api in enumerate(['GL','WG']):
        nv=x[3+3*pos:6+3*pos]
        pigment=x[15+pos]
        measured=x[9+3*pos:12+3*pos].astype(float)
        ref=np.array(quad['values'][j][3*pos:3*pos+3])
        models={'measured':measured,
                'endpoint32':model(p,nv,np.float32,False),
                'cross32':model(p,nv,np.float32,True),
                'cross64':model(p,nv,np.float64,True)}
        def error(rgb):
            d=np.abs(rgb.astype(float)-ref)
            return [float(d.max()),float((d*pigment*data['diffuse']/np.pi).max())]
        for a in addresses:
            r=values.setdefault(a,{})
            r[api]=dict(ref=ref.tolist(),measured=measured.tolist(),cross32=models['cross32'].tolist(),
                        errors={k:error(v) for k,v in models.items()})
assert len(values)==data['count']==367
ordered=sorted(values)
rows=[]
for api in ['GL','WG']:
    for method in models:
        err=np.array([values[a][api]['errors'][method] for a in ordered])
        assert np.all(np.isfinite(err))
        rows.append(dict(api=api,model=method,irradiance_peak=float(err[:,0].max()),diffuse_peak=float(err[:,1].max()),
                    diffuse_mean=float(err[:,1].mean()),diffuse_over=int((err[:,1]>gate).sum()),
                    peak_address=ordered[np.argmax(err[:,1])]))
assert max(x['irradiance_peak'] for x in rows if x['model']=='cross64')<1e-10
failed=[4*i+q for i,q in json.loads((root/'wood.json').read_text())['failing']]
details={str(k):values[k] for k in failed+[ordered[i] for i in (0,len(ordered)//4,len(ordered)//2,3*len(ordered)//4,-1)]}
delta=np.array([np.subtract(v['GL']['ref'],v['WG']['ref']) for v in values.values()])
out=dict(gate=gate,precision=quad['digits'],orders=quad['orders'],quadrature_peak=quad['largest_line_delta'],
         slots=len(ordered),unique=quad['count'],normal_sensitivity=float(np.abs(delta).max()),
         rows=rows,failed=failed,details=details)
(root/'comparison.json').write_text(json.dumps(out,indent=2)+'\n')
print('normal sensitivity',out['normal_sensitivity'])
for row in rows:print(*row.values())
print(next(iter(details.values())))
