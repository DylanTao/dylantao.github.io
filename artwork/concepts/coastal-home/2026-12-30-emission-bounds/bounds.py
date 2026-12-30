"""Conservative CPU diagnostic for the 24x crop, without optimization of any parameter."""
import sys,json
import numpy as np
from pathlib import Path

p=Path(sys.argv[1])
m=json.loads((p/'frames.json').read_text())['data'][0]
lamp=next(d for d in m["draws"] if d["lamp"])
eye=np.array(m['eye'])
inv=np.linalg.inv(np.array(m['projCam']).reshape(4,4).T@np.array(lamp['view']).reshape(4,4).T)
geometry=np.fromfile(p/('0-xyz'+str(lamp['id'])+'.bin'),'<f4').reshape(-1,3)
# Authored opal albedo, diffuser intensity (1.7) and the shelf line intensity (0.6)
# are from coastal_estate_architecture.py and update_coastal_arrival_stair_hall_manifest.py.
# The ratio below recovers the actual listening schedule level from the lamp uniform.
ymin=geometry[:,1].min().astype(float)
emission=np.array(lamp['lamp']['radiance'])
L0=np.array([1,.72,.46])*.6*(lamp['lamp']['intensity']/1.7)*np.array([.87,.73,.51])/np.pi
def get(n):return np.fromfile(p/f"0-{n}.bin","f4").reshape(360,640,4).astype(float)
coverage=get("energynativeopaque")[:,:,3]
y,x=np.where(coverage==1)
def position(dx,dy):
 ndc=np.array([(x+dx)/320-1,(y+dy)/180-1,np.zeros_like(x),np.ones_like(x)])
 world=inv@ndc
 dir=world[:3]/world[3]-eye[:,None]
 return (eye[:,None]+dir*((ymin-eye[1])/dir[1])).T
def inside(hit):
 return np.all((geometry.min(0)[[0,2]]<=hit[:,[0,2]])&(hit[:,[0,2]]<=geometry.max(0)[[0,2]]),axis=1)
def energy(hit):
 xx=hit[:,0];a=1.58+xx;b=1.58-xx
 dist=ymin-4.205
 q2=dist**2+(hit[:,2]-15.38)**2
 irr=dist/q2*(a/np.sqrt(a*a+q2)+b/np.sqrt(b*b+q2))
 return irr[:,None]*L0
rays=[position(*k) for k in [(3/8,1/8),(7/8,3/8),(1/8,5/8),(5/8,7/8)]]
middle=position(.5,.5)
bottom=np.array([inside(r) for r in rays])
B=get("blackOpaqueMip0")[y,x,:3];L=get("bothOpaqueMip0")[y,x,:3]
def half(x):return np.asarray(x).astype("f2").astype(float)
# Measurement only. No image controls the authored lighting model.
miss=(np.max(abs(get("bothMip0")[y,x,:3]-half(get("rearMip0")[y,x,:3])),axis=1)>1/1024)

# Restrict to fully covered points. Outside this set the unlit background
# could contain arbitrary contributions from different objects.
q=bottom.sum(0)[:,None]/4
e=energy(middle)
unlit=q*e
predicted=half(unlit+emission)
direct_change=q*(half(e+emission)-half(e))+(1-q)*half(emission)
candidate=half(B+direct_change)
def errors(a,b):
    return np.max(abs(a-b),axis=1)>1/1024
print("Total coverage histogram", np.unique(4*coverage,return_counts=True)[1])
print("Failures at full coverage",miss.sum(),"of",len(miss))
print("Estimated bottom samples",np.unique(q*4,return_counts=True))
print("Direct line estimate RGB min and max",unlit.min(0),unlit.max(0))
print("Measured unlit RGB min and max",B.min(0),B.max(0))
print("Estimated residual RGB min and max",(B-unlit).min(0),(B-unlit).max(0))
print("Unlit misses",errors(B,half(unlit)).sum())
print("Lit misses",errors(L,predicted).sum())
print("Applying only the estimated change to the resolved control")
print("Misses",errors(L,candidate).sum(),"retained",sum(miss&errors(L,candidate)),"new",sum((~miss)&errors(L,candidate)))
print("Omitted energy min and max at the previous misses",(B-unlit)[miss].min(0),(B-unlit)[miss].max(0))
# A rounding interval witness. Two possible unrounded values that
# round to the same half may produce different half values after emission.
h=B.astype("f2")
under=B-.49*(B-np.nextafter(h,np.float16(-np.inf)).astype(float))
over=B+.49*(np.nextafter(h,np.float16(np.inf)).astype(float)-B)
assert np.array_equal(half(under),B) and np.array_equal(half(over),B)
lo=half(under+emission)
hi=half(over+emission)
ambiguous=(hi-lo).max(1)>2/1024
print("Input cells allowing a two-tolerance spread",ambiguous.sum(),"including",np.sum(ambiguous&miss),"prior misses")
k=np.argmax((hi-lo)[:,0])
print("One red interval witness",B[k,0],"lower",lo[k,0],"upper",hi[k,0])
