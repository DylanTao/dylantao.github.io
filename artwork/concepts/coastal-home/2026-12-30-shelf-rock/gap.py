"""Bound the gain of adding any complete material, before attempting a shader port."""
from pathlib import Path
import numpy as np,sys,json
edge=Path(sys.argv[1])
p=edge/'trial/measurement/captures'
meta=json.loads((p/'frames.json').read_text())['data'][0]
base=json.loads((edge/'supported/table.json').read_text())
n=np.stack([np.fromfile(p/f'0-sampleIds{i}Mip0.bin','<f4').reshape(-1,4)[:,0] for i in range(4)],1)*4-1
active=np.isin(n,[t['id'] for t in base])
assert n.shape==(640*360,4)
gap=~active.all(1)
u,c=np.unique(n[~active],return_counts=True)
groups=[]
for a in c.argsort()[::-1]:
 k=int(u[a])
 draw=meta['draws'][k]
 complete=int(np.count_nonzero((active|(n==k)).all(1)&gap))
 groups.append(dict(draw=k,name=draw['object'],count=int(c[a]),possible=complete))
out=dict(missing_slots=int(c.sum()),incomplete_pixels=int(gap.sum()),materials=groups)
ref=Path(__file__).with_name('gap.json')
if '--record' in sys.argv:ref.write_text(json.dumps(out,indent=2)+'\n')
else:assert out==json.loads(ref.read_text())
