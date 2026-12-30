"""Select whole draws from camera geometry and available lighting, before scoring any pixels."""
import json,sys
from pathlib import Path
import numpy as np

old,out=map(Path,sys.argv[1:3])
p=old/'trial/measurement/captures'
f=json.loads((p/'frames.json').read_text())['data'][0]
assets=json.loads((out/'assets.json').read_text())
table=json.loads((out/'expanded/table.json').read_text())
def matrix(v,k=4):return np.reshape(v,(k,k)).T
u=f['surface']['values']
projection=matrix(f['projCam'])
J=matrix(u['directionalShadowMatrix[0]'])
assert np.array_equal(J[-1],[0,0,0,1])
size=np.array(u['directionalLightShadows[0].shadowMapSize'])
crop=f['surface']['shadow']
minimum=np.array([crop['x'],crop['y']])
maximum=minimum+[crop['width']-1,crop['height']-1]
def clip(poly):
    # Interpolate biased shadow coordinates across intersections in homogeneous space.
    for axis in range(3):
        for sign in (-1,1):
            if not len(poly):return poly
            distance=poly[:,3]+sign*poly[:,axis]
            if np.all(distance>=0):continue
            if np.all(distance<0):return []
            new=[]
            for j,v in enumerate(poly):
                a,b=distance[j-1],distance[j]
                if (a>=0)!=(b>=0):
                    t=a/(a-b)
                    new.append(poly[j-1]+t*(v-poly[j-1]))
                if b>=0:new.append(v)
            poly=np.array(new)
    return poly
def test(item):
    i=item['id']
    m=f.get(item['group'],assets.get(item['group']))
    draw=f['draws'][i]
    assert draw['id']==i and draw['instances']==1
    vals=m['values']
    model=matrix(vals['modelMatrix'])
    xyz=np.fromfile(p/f'0-xyz{i}.bin','<f4').reshape(-1,3)
    idx=np.fromfile(p/f'0-idx{i}.bin','<u4')[draw['start']:draw['start']+draw['count']].reshape(-1,3)
    view=matrix(draw['view'])
    points=np.column_stack((xyz,np.ones(len(xyz))))
    camera=points@view.T@projection.T
    world=points@model.T
    normals=np.array(m['attrs']['normal'])@matrix(vals['normalMatrix'],3).T@matrix(u['viewMatrix'])[:3,:3]
    normals/=np.maximum(1e-8,np.linalg.norm(normals,axis=1,keepdims=True))
    world[:,:3]+=normals*u['directionalLightShadows[0].shadowNormalBias']
    shadow=world@J.T
    combined=np.column_stack((camera,shadow[:,:2]))
    candidates=[clip(combined[ids]) for ids in idx]
    visible=[v[:,4:] for v in candidates if len(v)]
    assert visible
    tex=np.floor(np.concatenate(visible)*size+.5).astype(int)
    lo=tex.min(0)-2
    hi=tex.max(0)+1
    # One additional texel of margin for precision near the boundary.
    return dict(group=item['group'],id=i,min=lo.tolist(),max=hi.tolist(),visible_triangles=len(visible),
                covered=bool(np.all(lo>minimum) and np.all(hi<maximum)))
report=dict(minimum=minimum.tolist(),maximum=maximum.tolist(),groups=list(map(test,table)))
for row in report['groups']:print(row['group'],row['min'],row['max'],row['covered'])
(out/'preflight.json').write_text(json.dumps(report,indent=2)+'\n')
