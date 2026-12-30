import numpy as np,sys,json,hashlib
from pathlib import Path
base=Path(sys.argv[1])
def key(w):return np.fromfile(Path(w)/'rigged/shader-identity.bin','<f4')*4-1
n=key(base)
report={}
for v in ('all','skin'):
 x=key(v)
 assert x.size==n.size==921600 and np.array_equal(x,np.fromfile(Path(v)/'rigged/shader-check.bin','<f4')*4-1)
 ids=np.argwhere(x!=n).ravel()
 report[v]=[dict(pixel=int(i//4),slot=int(i%4),expected=int(n[i]),got=int(x[i])) for i in ids]
 report[v]=dict(count=len(ids),examples=report[v][:3],sha256=hashlib.sha256(x.tobytes()).hexdigest())
out=Path(__file__).with_name('disagreements.json')
print(report)
if '--record' in sys.argv:out.write_text(json.dumps(report,indent=2)+'\n')
else:assert json.loads(out.read_text())==report
