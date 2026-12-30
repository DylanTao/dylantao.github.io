"""Independent integration of positive, inverse-square, Lambertian line segments."""
import json,math,sys
from pathlib import Path
import numpy as np
import mpmath as mp
mp.mp.dps=60
data=json.loads(Path(sys.argv[1]).read_text())
q=lambda x:mp.mpf(float(x))
vector=lambda x:tuple(map(q,x))
dot=lambda a,b:sum(x*y for x,y in zip(a,b))
length=lambda a:mp.sqrt(dot(a,a))
norm=lambda a:tuple(x/length(a) for x in a)
matrix=list(map(vector,zip(*data['view'])))
lights=[[vector(v) for v in line] for line in data['lights']]
def rule(n):
    x,w=mp.gauss_quadrature(n,'legendre')
    return list(zip(x,w))
rules=[rule(n) for n in (16,24)]
def integrate(p,n,a,b):
    # Original parameter is arc length along the light. Clip only where
    # the numerator changes sign. The angle substitution distributes
    # nodes around the foot of the perpendicular for nearby sources.
    r=tuple(x-y for x,y in zip(a,p))
    d=tuple(y-x for x,y in zip(a,b))
    size=length(d)
    dr=norm(d)
    projection=dot(r,dr)
    h=length([x-projection*y for x,y in zip(r,dr)])
    assert h>0
    first,slope=dot(r,n),dot(dr,n)
    last=first+slope*size
    if max(first,last)<=0:return mp.mpf(0),mp.mpf(0)
    lo=-first/slope if first<0 else 0
    hi=-first/slope if last<0 else size
    t0,t1=[mp.atan((projection+s)/h) for s in (lo,hi)]
    half=(t1-t0)/2
    mid=(t0+t1)/2
    def value(t):
        z=mp.tan(mid+half*t)
        s=h*z-projection
        disp=[x+s*y for x,y in zip(r,dr)]
        return half*h*(1+z*z)*max(dot(disp,n),0)/length(disp)**3
    a,b=[mp.fsum(w*value(t) for t,w in nodes) for nodes in rules]
    return b,abs(a-b)
def reference(p,n):
    parts=[]
    for a,b,c in lights:
        j,err=integrate(p,n,a,b)
        parts.append((j,c,err))
    return [sum(j*c[k] for j,c,err in parts) for k in range(3)],max(z for j,c,z in parts)
records=[]
worst=mp.mpf(0)
for k in data['slots']:
    x=np.frombuffer(bytes.fromhex(k),'<f4')
    p=vector(x[:3])
    refs=[]
    for start in (3,6):
        nv=vector(x[start:start+3])
        n=norm([dot(row,nv) for row in matrix])
        val,e=reference(p,n)
        worst=max(worst,e)
        refs.extend(map(float,val))
    records.append(refs)
assert worst<mp.mpf('1e-24')
out=dict(digits=mp.mp.dps,orders=[16,24],largest_line_delta=float(worst),count=len(records),values=records)
Path(sys.argv[2]).write_text(json.dumps(out,separators=(',',':'))+'\n')
print(len(records),mp.nstr(worst,8))
