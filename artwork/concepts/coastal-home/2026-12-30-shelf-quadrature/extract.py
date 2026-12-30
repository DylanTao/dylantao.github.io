"""Extract the measured inputs from both runs. No synthetic lamp colors."""
import hashlib,json,runpy,sys
from pathlib import Path
import numpy as np
prior,archive,out=map(Path,sys.argv[1:4])
sys.argv=['audit.py',str(prior/'trial/measurement/captures'),str(prior/'wood-derivatives/captures'),str(out)]
state=runpy.run_path(str(archive/'audit.py'))
assert json.loads((out/'wood.json').read_text())==json.loads((archive/'wood.json').read_text())
f,g,sel,gl,wg=[state[k] for k in ('f','g','sel','gl','wg')]
u=f['wood']['values']
assert np.array_equal(gl[:,0,:3],wg[:,0])
assert len(gl)==367 and u['installActive']==1
def check(family):
    result=[]
    for i,(lo,hi,color) in enumerate(zip(*(u['install'+family+k+'[0]'] for k in ['Min','Max','Color']))):
        if sum(color[:3])<=0:continue
        p=gl[:,0,:3]
        active=((p>=np.array(lo[:3])-.05001)&(p<=np.array(hi[:3])+.05001)).all(1)
        if active.any():
            assert active.all() and len(lo)==4 and lo[3]==0
            result.append(i)
    return result
assert check('Point')==[]
ids=check('Line')
assert ids==[10,16,17]
lights=[[u['installLine'+k+'[0]'][i] for k in ['A','B','Color']] for i in ids]
m=np.array(u['viewMatrix']).reshape(4,4).T[:3,:3]
manifest=dict(count=int(sel.sum()),ids=ids,lights=lights,view=m.tolist(),diffuse=u['diffuse'],
              gl=hashlib.sha256(gl.tobytes()).hexdigest(),wg=hashlib.sha256(wg.tobytes()).hexdigest())
# Deduplicate by all inputs and controls. Preserve every sample address.
rows={}
for j,(pixel,sample) in enumerate(np.argwhere(sel).tolist()):
    key=np.concatenate([gl[j,0,:3],gl[j,1,:3],wg[j,1],gl[j,3,:3],wg[j,3],gl[j,0,3:4],wg[j,4,:1]]).tobytes().hex()
    rows.setdefault(key,[]).append(4*pixel+sample)
manifest['fields']='little-endian f32 position, GL view normal, WG view normal, GL sum, WG sum, GL pigment, WG pigment'
manifest['slots']=rows
(out/'slots.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
print(len(rows),manifest['count'])
