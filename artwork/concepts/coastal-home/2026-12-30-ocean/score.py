"""Scene-linear ocean checks. Compare every visible sample before tone mapping."""
from pathlib import Path
import hashlib
import json
import sys
import numpy as np

LIMIT = 1 / 1024
def read(p):
    return json.loads(p.read_bytes())

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def check(stem, tag, n):
    path = Path(stem + '-ocean-check') / (tag + str(n))
    gl = Path(stem + '-ocean-gl') / (read(path/'run.json').get('reference','native') + str(n))
    before = Path(stem + '-beach-check') / ('trial' + str(n))
    cfg, ref, prev = (read(p / f) for p,f in [(path,'run.json'),(gl,'inputs.json'),(before,'run.json')])
    stage = cfg['stage']
    mode, axes = {
        'normal': ('normal',[0,1,2]), 'rough': ('normal',[3]),
        'leaving':('leaving',[0,1,2]),'foam':('leaving',[3]),
        'light':('lambert',[0,1,2]),'spec':('indirect',[0,1,2]),
        'bottom':('bottom',[0,1,2]),'glint':('glitter',[0,1,2])
    }.get(stage, ('lit',[0,1,2]))
    shape = (360*n,640*n)
    assert cfg['material']==prev['material'] and cfg['sky']==prev['sky']
    assert (cfg['h'],cfg['w'])==shape==(ref['h'],ref['w'])
    assert cfg['browser']==ref['browser']==prev['browser']
    frames=[]
    for i in range(1,7):
        def data(d,k,dtype,hashes,channels=1):
            p=d/f'{i}-{k}'
            h = sha(p)
            record=hashes[p.name]
            assert h==(record['hash'] if isinstance(record,dict) else record),p
            return np.fromfile(p,dtype).reshape(shape if channels==1 else (*shape,channels))
        get=lambda k,t='u1',c=1:data(path,'gpu-'+k,t,cfg['hashes'],c)
        buf=ref['assets']
        other=lambda k,t='u1',c=1:data(gl,'gl-'+k,t,buf,c)
        mask=other('id')
        ids=get('id')
        assert np.array_equal(ids,np.where(mask==0,15,mask))
        assert np.array_equal(ids,data(before,'gpu-id','u1',prev['hashes']))
        depth=get('depth','<f4')
        assert np.array_equal(depth,other('depth','<f4'))
        assert np.array_equal(depth,data(before,'gpu-depth','<f4',prev['hashes']))
        covered = ids==12
        raw=get('light','<f4',4)
        assert np.isfinite(raw).all() and np.array_equal(raw[:,:,3],ids)
        mark=data(before,'gpu-light','<f4',prev['hashes'],4)
        assert not np.any((mark.view('u4')!=raw.view('u4'))[~covered])
        if (gl/f'{i}-gl-{mode}').exists():
            expected=other(mode,'<f4',4)
        else:
            more = gl.parent / f'detail{n}'
            expected = data(more, 'gl-'+mode,'<f4',read(more/'inputs.json')['assets'],4)
        a=raw[covered][:,:len(axes)]
        b=expected[covered][:,axes]
        assert np.isfinite(b).all()
        e=np.abs(a-b).max(axis=1)
        j=e.argmax()
        y,x=np.nonzero(covered)
        info=dict(count=int(e.size),over=int((e>LIMIT).sum()),above01=int((e>.01).sum()),peak=float(e[j]),
                  p99=float(np.quantile(e,.99)),average=float(e.mean(dtype='f8')),maxAt=[int(x[j]),int(y[j])],
                  expected=b[j].tolist(),got=a[j].tolist(),depth=cfg['hashes'][f'{i}-gpu-depth'],
                  ids=cfg['hashes'][f'{i}-gpu-id'],color=cfg['hashes'][f'{i}-gpu-light'])
        frames.append(info)
        print(i,info['count'],'over',info['over'],'peak %.6g'%info['peak'],'avg %.6g'%info['average'],info['maxAt'])
    assert frames[0]==frames[-1]
    print(n,tag,'distinct',sum(f['count'] for f in frames[:5]),'misses',sum(f['over'] for f in frames[:5]))
    return dict(frames=frames,stage=stage,shader=cfg['shader'],browser=cfg['browser'],water=cfg['info']['bytes'])
if __name__=='__main__':
    root,label,size=sys.argv[1:]
    report=check(root,label,int(size))
    target=Path(root+'-ocean-check')/(label+size+'.json')
    target.write_text(json.dumps(report,indent=2)+'\n')
