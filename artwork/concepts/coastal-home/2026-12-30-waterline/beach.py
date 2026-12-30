"""Which pixels of the apparent gap were dry beach and which were wet?"""
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image
from score import data, read, photo

def verify(frames):
    total = dry = wet = covered = 0
    for n in (2, 3):
        group=frames[str(n)]
        assert group['buffers']==221372 and len(group['frames'])==6
        for i,r in enumerate(group['frames'],1):
            assert r['gap'] > 0 and r['gap']==r['dry']+r['wet']
            assert r['elsewhere']==0 and r['overWater']>0
            for kind in ['depth','id']:
                assert group['native'][f'{i}-gl-{kind}']==group['gpu'][f'{i}-gpu-{kind}']
            if i==6:
                assert r==group['frames'][0]
                continue
            total+=r['gap']
            dry+=r['dry']
            wet+=r['wet']
            covered+=r['overWater']
    assert total==407352
    print('Formerly empty',total,'dry',dry,'wet',wet,'water covered',covered)

def collect(stem):
    groups={}
    board=Image.new('RGB',(1284,724),'#F0E4CF')
    for n in (2,3):
        shape=(n*360,n*640)
        gpu=Path(stem+f'-wave-check/sand{n}')
        native=Path(stem+f'-shore-fill/native{n}')
        bare=Path(stem+f'-flight-sea/native{n}')
        run=read(gpu/'run.json')
        result=groups[str(n)]={'buffers':run['info']['sand'],'gpu':run['hashes'],'native':{},'frames':[]}
        for i in range(1,7):
            ref=[]
            for name,dtype in [('id','u1'),('depth','<f4')]:
                previous=data(bare/f'{i}-gl-{name}',dtype,shape,{})
                a=data(native/f'{i}-gl-{name}',dtype,shape,result['native'])
                b=data(gpu/f'{i}-gpu-{name}',dtype,shape,result['gpu'])
                assert np.array_equal(a,b)
                ref.append((previous,b))
            (before,after),(z,d)=ref
            # The GPU readback has the lowest scanline first. Only count an
            # empty pixel with rock higher up and water below in its column.
            under=np.maximum.accumulate((before==12),axis=0)
            above=np.maximum.accumulate(((before>0)&(before<=11))[::-1],axis=0)[::-1]
            gap=under&above&(before==0)
            result['frames'].append(dict(gap=int(gap.sum()),dry=int(np.sum(gap&(after==13))),
                wet=int(np.sum(gap&(after==14))),overWater=int(np.sum((before==12)&(after>12))),
                elsewhere=int(np.sum((after<=12)&((before!=after)|(z!=d))))))
            if n==3 and i in [1,4]:
                for k,ids in enumerate((before,after)):
                    crop=photo(ids).resize((640,360),Image.Resampling.LANCZOS)
                    board.paste(crop,(k*644,0 if i==1 else 364))
    verify(groups)
    root=Path(stem+'-wave-check')
    board.save(root/'sand.webp',quality=94)
    (root/'sand.json').write_text(json.dumps(groups,indent=2)+'\n')

if __name__=='__main__':
    if len(sys.argv)==2:collect(sys.argv[1])
    else:verify(read(Path(__file__).with_name('sand.json')))
