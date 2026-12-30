"""Compare native surface ownership and depth, with four stages and two controls."""
import hashlib
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from audit import audit

def read(p):
    return json.loads(p.read_bytes())

def data(p, kind, shape, hashes):
    b=p.read_bytes()
    h=hashlib.sha256(b).hexdigest()
    if p.name in hashes:
        assert hashes[p.name]==h
    hashes[p.name]=h
    return np.frombuffer(b,kind).reshape(shape)

def compare(ref,got):
    a,z=ref
    b,d=got
    wrong=a!=b
    gap=np.abs(z-d)
    assert np.isfinite(gap).all() and np.all((d>=0)&(d<=1)) and np.max(b)<=12
    return dict(owner=int(wrong.sum()),ties=int((wrong & (z==d)).sum()),
                changedDepth=int(np.count_nonzero(gap)),peak=float(gap.max()),
                above=int((gap>1e-5).sum()),water=int((b==12).sum()))

def verify(summary):
    samples=over=0
    for n in (2,3):
        r=summary[str(n)]
        assert r['bytes']==dict(buffers=618940,textures=27956,total=646896,update=144)
        for v,count in [('point',76 if n==2 else 147),('order',0 if n==2 else 2),('phase',0),('sum',0)]:
            batch=r[v]
            assert len(batch)==6 and sum(p['owner']for p in batch)==count
            assert all(not p['above'] and p['peak']<=1e-5 for p in batch)
            assert batch[0]==batch[-1]
            for channel in ['id','depth']:
                assert r['hashes'][v]['1-gpu-'+channel]==r['hashes'][v]['6-gpu-'+channel]
        assert sum(p['ties']for p in r['point'])==(76 if n==2 else 145)
        for row in r['checks']:
            assert row['water'] and not (row['otherChanges'] or row['behind'])
        for i,p in enumerate(r['sum'],1):
            assert p['changedDepth']==0 and p['water']==r['checks'][i]['water']
            for channel in ['id','depth']:
                assert r['hashes']['sum'][f'{i}-gpu-{channel}']==r['hashes']['native'][f'{i}-gl-{channel}']
            if i<=5:
                samples+=p['water']
                over+=r['checks'][i]['overRock']
        for control in ['later','bare']:
            assert r[control]['owner']>100 and r[control]['above']>100
        print(n*640,'pixels changed by clock',r['later']['owner'],'shore',r['bare']['owner'])
    assert samples==1693586 and over==127761
    assert summary['2']['inputs']==summary['3']['inputs']
    print('water',samples,'covering rock',over)

def photo(ids):
    # Categorical rendering. Preserve each rock ID. No lighting or invented reflections.
    colors=np.array(['293946','B18467','C2936A','AC7656','D1AA87','C6A787','CCA989','E1C7A3','D4B296','C3A188','DEC5A4','D5AF8A','5BABAC','F5DCAC','AC8763'])
    palette=np.array([list(bytes.fromhex(x))for x in colors],dtype=np.uint8)
    return Image.fromarray(palette[ids[::-1]])

def collect(stem):
    source=Path(stem+'-flight-sea')
    output=Path(stem+'-wave-check')
    summary={}
    for n in (2,3):
        native=source/f'native{n}'
        r=summary[str(n)]={'hashes':{'native':{}}}
        r['checks']=audit(Path(stem+f'-flight/native{n}'),native)
        shape=(360*n,640*n)
        def get(d,i,t,h):
            return tuple(data(d/f'{i}-{t}-{k}',kind,shape,h)for k,kind in [('id','u1'),('depth','<f4')])
        refs=[get(native,i,'gl',r['hashes']['native']) for i in range(1,7)]
        r['inputs']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in native.glob("ocean*")}
        for tag in ['point','order','phase','sum']:
            folder=output/(tag+str(n))
            run=read(folder/'run.json')
            assert run['inputs']==r['inputs']['ocean.json']
            hashes=r['hashes'][tag]=run['hashes']
            assert all(hashes[k]==v for k,v in r['inputs'].items() if k!='ocean.json')
            r[tag]=[compare(ref,get(folder,i,'gpu',hashes))for i,ref in enumerate(refs,1)]
        r['bytes']=run['info']['bytes']
        for control in ['bare','later']:
            alt=get(folder,control,'gpu',hashes)
            r[control]=compare(refs[3],alt)
        if n==3:
            board=Image.new("RGB",(1284,724),'#F0E4CF')
            for k,i in enumerate([1,3,'bare',4]):
                pic=photo(get(folder,i,'gpu',hashes)[0]).resize((640,360),Image.Resampling.LANCZOS)
                board.paste(pic,(k%2*644,k//2*364))
            board.save(output/'shore.webp',quality=94)
    verify(summary)
    (output/'water.json').write_text(json.dumps(summary,indent=2)+'\n')

if __name__=='__main__':
    if len(sys.argv)==2: collect(sys.argv[1])
    else: verify(read(Path(__file__).with_name('water.json')))
