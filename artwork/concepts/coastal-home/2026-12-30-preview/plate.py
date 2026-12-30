"""Keep the preview and the glass experiments separate. Read only local Playwright captures."""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image

def read(p):
    return json.loads(p.read_bytes())

def verify(j):
    comparisons=j['downloads']['summary']
    assert len(comparisons)==6
    for row in comparisons:
        assert row['before']==[7,173870]
        assert row['after']==([7,173870] if row['mode']=='ordinary' else [1,23944])
        assert row['reopened']==[7,1 if row['mode']=='save' else 7]
        assert not row['look']['changed']
    for name,rows in j['clock'].items():
        baseline, stronger=rows
        assert (baseline['x'],baseline['y'])==(stronger['x'],stronger['y'])
        assert stronger['maximum']<baseline['maximum'] and stronger['maximum']<=16
        print(name, baseline['maximum'],stronger['maximum'])

def collect(p):
    j={'downloads':read(p/'run1/summary.json'),'clock':{}}
    board=Image.new("RGB",(3*360+2*3,2*240+3),'#76818a')
    for i,name in enumerate(['noon390','evening390','noon1440']):
        rows=[]
        for k,folder in enumerate(['glass2','glass3']):
            group=p/folder
            data=read(group/(name+'.json'))
            assert data['theme']+str(1440 if i==2 else 390)==name
            assert data['behind'][2]==['paper','90%' if k else '56%']
            assert data['behind']==data['away']
            front,empty=[Image.open(group/(name+'-actual'+stage+'.png')).convert("RGB")for stage in ['behind','away']]
            delta=abs(np.asarray(front,dtype=int)-np.asarray(empty,dtype=int))
            rows.append(dict(x=data['behind'][0]['x'],y=data['behind'][0]['y'],maximum=int(delta.max()),overTen=int((delta.max(axis=-1)>10).sum())))
            board.paste(front.crop((0,0,front.width,int(front.width*2/3))).resize((360,240),Image.Resampling.LANCZOS),(i*363,k*243))
        j['clock'][name]=rows
    verify(j)
    board.save(p/'clock.webp',lossless=True)
    (p/'observed.json').write_text(json.dumps(j,indent=2)+'\n')

if __name__=='__main__':
    if len(sys.argv)==2:collect(Path(sys.argv[1]))
    else:verify(read(Path(__file__).with_name('observed.json')))
