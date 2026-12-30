"""Geometric bounds only. No surface shader or native radiance reads."""
import sys,json
from pathlib import Path
import numpy as np

base=Path(sys.argv[1])
frame,=json.loads((base/"frames.json").read_text())["data"]
u=frame["surface"]["values"]
draws=frame["draws"]
lamp,=[i for i,d in enumerate(draws) if d["lamp"]]
wood,=[i for i,d in enumerate(draws) if d["object"]=="core_private_bar__honey_ash"]
assert draws[wood]["view"]==draws[lamp]["view"]
def read(name,dtype="<f4"):
    return np.fromfile(base/f"0-{name}.bin",dtype)
idx=str(draws[wood]["id"])
pos=read("xyz"+idx).reshape(-1,3).astype(float)
tri=pos[read("idx"+idx,"<u4").reshape(-1,3)]
tags=read("identity").reshape(-1,4)*4-1
rows,q=np.where((tags==wood)&(tags==lamp).any(axis=1)[:,None])
assert len(rows)==367
# D3D11 4x positions used in the preceding shelf calibration.
x=(rows%frame["w"]+np.array([3,7,1,5])[q]/8)*2/frame["w"]-1
y=(rows//frame["w"]+np.array([1,3,5,7])[q]/8)*2/frame["h"]-1
view=np.reshape(draws[wood]["view"],(4,4)).T
proj=np.reshape(frame["projCam"],(4,4)).T
eye=np.linalg.inv(view)[:3,3]
near=np.column_stack([x,y,np.zeros_like(x),np.ones_like(x)])@np.linalg.inv(proj@view).T
direction=near[:,:3]/near[:,3:]-eye
direction/=np.linalg.norm(direction,axis=1)[:,None]
a=tri[:,0]
e1=tri[:,1]-a
e2=tri[:,2]-a
ray0=eye-a
p=np.cross(direction[:,None,:],e2)
dot=lambda a,b:np.sum(a*b,axis=-1)
det=dot(e1,p)
cross=np.cross(ray0,e1)
with np.errstate(divide='ignore',invalid='ignore'):
    v=dot(ray0,p)/det
    w=dot(direction[:,None,:],cross)/det
    t=dot(e2,cross)/det
ok=(v>=0)&(w>=0)&(v+w<=1)&(t>0)
hits=ok.any(axis=1)
first=np.where(ok,t,np.inf).argmin(axis=1)
r=np.where(hits)[0]
faces=first[hits]
point=eye+direction[hits]*t[r,faces,None]
def support(x,lo,hi,margin):
    return np.any(((x>=np.array(lo)-margin)&(x<=np.array(hi)+margin)).all(axis=1))
regions=[]
for i,(lo,hi,origin,axis) in enumerate(zip(*[u["slfRegion"+k+"[0]"] for k in ("Min","Max","Frame","Axis")])):
    local=point
    if axis[2]>.5:
        delta=point-origin[:3]
        distance=delta[:,[0,2]]@axis[:2]*axis[3]
        local=np.column_stack(((delta[:,0]*axis[1]-delta[:,2]*axis[0])*axis[3],delta[:,1]-origin[3]*distance,distance))
    if support(local,lo,hi,.25):regions.append(i)
assert regions==[10]
lo,hi=[np.array(u["slfRegion"+k+"[0]"][10]) for k in ("Min","Max")]
cage=np.clip(2*(point-lo)/(hi-lo)-.5,0.,1.)
probes=[80+k for k in range(8) if np.any(np.prod(np.where([k&1,k&2,k&4],cage,1-cage),axis=1)>0)]
def fixture(family):
    return [i for i,(lo,hi,c) in enumerate(zip(*[u["install"+family+k+"[0]"] for k in ("Min","Max","Color")])) if sum(c[:3])>0 and support(point,lo[:3],hi,.05001)]
# Every possible unit normal moves the shadow lookup by at most the matrix
# row norm times the active normal bias. Check the complete 4x4 kernel bounds.
light=np.reshape(u["directionalShadowMatrix[0]"],(4,4)).T
assert np.array_equal(light[3],[0,0,0,1])
size=np.array(u["directionalLightShadows[0].shadowMapSize"])
extent=np.linalg.norm(light[:2,:3],axis=1)*u["directionalLightShadows[0].shadowNormalBias"]
uv=point@light[:2,:3].T+light[:2,3]
kernel_min=np.floor((uv.min(0)-extent)*size+.5).astype(int)-2
kernel_max=np.floor((uv.max(0)+extent)*size+.5).astype(int)+1
crop=frame["surface"]["shadow"]
origin=np.array([crop["x"],crop["y"]])
assert np.all(kernel_min>=origin) and np.all(kernel_max<origin+[crop["width"],crop["height"]])
face_ids,counts=np.unique(faces,return_counts=True)
report=dict(face_hits=dict(zip(face_ids.tolist(),counts.tolist())),kernel_min=kernel_min.tolist(),kernel_max=kernel_max.tolist(),cast=len(rows),hits=len(r),distinct_faces=len(set(faces)),minimum=point.min(0).tolist(),maximum=point.max(0).tolist(),regions=regions,probes=probes,lines=fixture("Line"),points=fixture("Point"))
print(json.dumps(report,indent=2))
Path(sys.argv[2],"bounds.json").write_text(json.dumps(report,indent=2)+"\n")
