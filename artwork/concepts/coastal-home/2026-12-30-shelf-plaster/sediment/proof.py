"""Bound the dry sediment branch with every captured triangle. No score inputs."""
import json
import sys
from pathlib import Path
import numpy as np

p=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent.parent / '2026-12-30-shelf-wide/capture/trial/measurement/captures'
f=json.loads((p/'frames.json').read_text())['data'][0]
mat=lambda x:np.array(x).reshape((4,4)).T
projection=mat(f['projCam'])
camera=mat(f['matrix'])
assert projection[1,1]>0
def clip(poly):
    # Clip against all six planes before bounding world-space Y.
    for axis in range(3):
        for sign in (-1,1):
            distance=poly[:,3]+sign*poly[:,axis]
            if np.all(distance>=0): continue
            if np.all(distance<0): return np.empty((0,7))
            new=[]
            for j,v in enumerate(poly):
                a,b=distance[j-1],distance[j]
                if (a>=0)!=(b>=0):
                    new.append(poly[j-1]+a/(a-b)*(v-poly[j-1]))
                if b>=0: new.append(v)
            poly=np.array(new)
    return poly

def proof(k,name,count,vertices,triangles):
    d=f['draws'][k]
    assert d['object']==name and d['instances']==1
    assert d['name']==('La Jolla bluff sandstone' if k==147 else 'golden coastal sandstone')
    xyz=np.fromfile(p/f'0-xyz{k}.bin','<f4').reshape(-1,3)
    idx=np.fromfile(p/f'0-idx{k}.bin','<u4')[d['start']:d['start']+d['count']].reshape(-1,3)
    assert len(xyz)==vertices and len(idx)==triangles
    points=np.column_stack([xyz,np.ones(len(xyz))])
    view=mat(d['view'])
    uv=points@view.T@projection.T
    model=(np.linalg.inv(camera)@view).astype('f4')
    world=(points@model.T)[:,:3]
    joined=np.column_stack([uv,world])
    # Early reject only when the whole face is outside a common plane.
    a=uv[idx]
    bad=np.any(np.all(a[:,:,:3] > a[:,:,3:4],axis=1) | np.all(-a[:,:,:3] > a[:,:,3:4],axis=1),axis=1)
    widths=[]
    triangles_in=[]
    bounds=[]
    for tri in idx[~bad]:
        poly=clip(joined[tri])
        if len(poly):
            triangles_in.append(tri)
            # Rational screen interpolation of p over this plane.
            screen=poly[:,:2]/poly[:,3:4]*np.array([f["w"],f["h"]])*.5
            C=np.column_stack((screen,np.ones(len(poly))))
            wt=1/poly[:,3:4]
            A,_,rank,_=np.linalg.lstsq(C,np.column_stack((wt,wt*poly[:,4:7])),rcond=None)
            assert rank==3
            D=wt.min()-3*(abs(A[0,0])+abs(A[1,0]))
            assert D>0
            width=0
            for j in (0,1):
                # sup over convex hull plus 2px apron
                b,d=A[j,1:],A[j,0]
                e=np.linalg.norm(b-d*poly[:,4:7],axis=1).max()
                shift=(2/D)*sum(np.linalg.norm(A[t,1:]-A[t,0]*poly[:,4:7],axis=1).max() for t in (0,1))
                width=max(width,(e+abs(d)*shift)/D)
            widths.append(width)
            bounds.extend(poly[:,5])
    assert len(triangles_in)==count
    lo,hi=map(float,[min(bounds),max(bounds)])
    tri=world[triangles_in]
    normals=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    norms=np.linalg.norm(normals,axis=1)
    assert np.all(norms>0)
    up=np.abs(normals[:,1]/norms)
    # Check every parent triangle for the branches that affect the
    # relief gradient. The upper shelf affects paint only, so the clipped
    # max Y suffices for this one term.
    parent_lo=float(tri[:,:,1].min())
    parent_hi=float(tri[:,:,1].max())
    assert lo>-5.221 and hi<5.7 # above the cap + ledge and below upper cut
    assert parent_lo - 4*max(widths)>-5.221 and (parent_hi + 4*max(widths)<4.5 or np.all(up==0)) # ground = 0
    # Since grain/stone noise are in [0,1], p.y + .15*(detail-.5)
    # is > -6.1 and |p.y + 6.95 + .1*(detail-.5)| > .22.
    assert lo-.075 > -6.1 and lo+6.95-.05>.22
    assert max(widths)<.025 # detailFade=1 for these draws
    return dict(id=k,widthBound=max(widths),object=name,clipped=count,worldY=[lo,hi],parentY=[parent_lo,parent_hi],maxAbsNormalY=float(max(up)))
print(json.dumps([
 proof(97,'core_arrival_wall__golden_coastal_sandstone',8,470,316),
 proof(146,'coast_continuous_cliff_foundation',33,26751,45843),
 proof(147,'coast_continuous_cliff_foundation_2',15,34005,63865)
],indent=2))
