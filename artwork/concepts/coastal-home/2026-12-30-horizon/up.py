"""Look above the terrain. Compare the measured sky in linear light at full resolution."""
import sys,json
from pathlib import Path
import numpy as np
from score import read,sha

def verify(d):
    assert set(d) == {'2', '3'}
    for n,group in d.items():
        assert group['samples']==int(n)**2*640*360*6
        assert len(group['frames'])==6 and group['frames'][0]==group['frames'][5]
        assert all(q['peak']<=1/1024 and q['over']==0 and q['minY']>0 and q['sun']>0 for q in group['frames'])
        assert [j+1 for j,r in enumerate(group["frames"]) if r["moonMargin"]>0]==[3]
        assert all(abs(r["moonMargin"])>1.6*r["radius"] for r in group["frames"])
        assert group["frames"][2]["discPeak"]<=1/1024 and group["frames"][2]["discSamples"]>100
        print('up',640*int(n),group['samples'],max(q['peak'] for q in group['frames']))

def compare(stem,n):
    gl=Path(stem+f'-visible-gl/up{n}')
    gpu=Path(stem+f'-visible-check/up{n}')
    original=read(Path(stem+f'-visible-gl/native{n}/inputs.json'))
    data=read(gl/'inputs.json')
    run=read(gpu/'run.json')
    assert original['geometry']==data['geometry'] and original['textures']==data['textures']
    out=[]
    a=1.05
    c,s=np.cos(a),np.sin(a)
    rot=np.array([[1,0,0,0],[0,c,s,0],[0,-s,c,0],[0,0,0,1]])
    for i,f in enumerate(data['frames'][1:],1):
        low=np.array(original['frames'][i]['view']).reshape(4,4).T
        view=np.array(f['view']).reshape(4,4).T
        assert np.allclose(rot@low,view,rtol=0,atol=1e-11)
        h,w=f["h"],f["w"]
        ref=np.fromfile(gl/f'{i}-gl-sky','<f4').reshape(h,w,4)
        raw=np.fromfile(gpu/f'{i}-gpu-light','<f4').reshape(h,w,4)
        assert (ref[:,:,3]==1.).all() and (raw[:,:,3]==15.).all()
        assert sha(gpu/f'{i}-gpu-light')==run["hashes"][f'{i}-gpu-light']
        assert (h,w)==(360*n,640*n)==(run['h'],run['w'])
        for attachment,kind,value in [('depth','<f4',1.),('id','u1',15)]:
            name=f'{i}-gpu-{attachment}'
            assert sha(gpu/name)==run['hashes'][name]
            assert (np.fromfile(gpu/name,kind).reshape(h,w)==value).all()
        d=np.abs(ref[:,:,:3]-raw[:,:,:3]).max(axis=2)
        assert np.isfinite(d).all()
        half=np.radians(f["fov"])/2
        bound=np.arctan(np.tan(half)*np.hypot(1.,w/h))
        def angle(name):
            ray=np.array(f["sky"][name][:3])
            return float(np.degrees(np.arccos(np.clip(-np.dot(view[2,:3],ray)/np.linalg.norm(ray),-1,1))-bound))
        # Signed angular clearance from all four frustum planes. Positive inside.
        ray=view[:3,:3]@np.array(f["sky"]["atmoMoon"][:3])
        ray/=np.linalg.norm(ray)
        horiz=np.arctan(np.tan(half)*w/h)
        margin=min(np.arcsin(np.clip(-ray[2]*np.sin(k)-abs(axis)*np.cos(k),-1.,1.)) for axis,k in zip(ray[:2],[horiz,half]))
        radius=f["sky"]["atmoMoonDisc"][0]
        assert f["sky"]["atmoMoonDisc"][3]>0
        x=(2*(np.arange(w)+.5)/w-1)*np.tan(horiz)
        y=(2*(np.arange(h)+.5)/h-1)[:,None]*np.tan(half)
        mask=(x*ray[0]+y*ray[1]-ray[2])/np.sqrt(1+x*x+y*y)>=np.cos(radius)
        out.append(dict(moonMargin=float(np.degrees(margin)),radius=float(np.degrees(radius)),
            discSamples=int(mask.sum()),discPeak=float(d[mask].max(initial=0)),minY=float(np.sin(a-f["pose"][1]-half)),sun=angle("atmoSun"),moon=angle("atmoMoon"),peak=float(d.max()),over=int((d>1/1024).sum()),average=float(d.mean(dtype="f8")),native=sha(gl/f'{i}-gl-sky'),gpu=sha(gpu/f'{i}-gpu-light')))
        print(w,i,out[-1]['peak'],out[-1]['over'])
    return dict(samples=w*h*len(out),frames=out)

if __name__=='__main__':
    if len(sys.argv)==1:verify(read(Path(__file__).with_name('up.json')))
    else:
        stem=sys.argv[1]
        d={n:compare(stem,int(n)) for n in sys.argv[2:]}
        verify(d)
        (Path(stem+'-visible-check')/'up.json').write_text(json.dumps(d,indent=2)+'\n')
