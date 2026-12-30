from pathlib import Path
import numpy as np
import sys
d=Path(sys.argv[1]);p=Path(sys.argv[2])
def image(k):
 return np.fromfile(d/('shader-'+k+'.bin'),'<f4').reshape(-1,4)*4
a=image('DEPTH_COMPONENT24'); b=image('DEPTH_COMPONENT32F')
c=image('depth24pluslow')+128*image('depth24plushigh')
e=image('depth32floatlow')+128*image('depth32floathigh')
n=np.stack([np.fromfile(p/f'0-sampleIds{i}Mip0.bin','<f4').reshape(-1,4)[:,0]*4-1 for i in range(4)],1)
q=n==166
for k,t in [('gl24',a),('gl32',b),('wg24',c),('wg32',e)]:
 print(k,t[201887],(t[q]!=a[q]).sum(),(t[q]!=c[q]).sum(),(t[q]==0).sum(),(t>0).sum())
print('first',np.argwhere(q&(c!=a))[:5])
idx=np.fromfile(p/'0-idx166.bin','<u4').reshape(-1,3)
pts=np.fromfile(p/'0-xyz166.bin','<f4').reshape(-1,3)
import json
f=json.loads((p/'frames.json').read_text())['data'][0]
view=np.array(next(k for k in f['draws'] if k['id']==166)['view']).reshape(4,4).T
proj=np.array(f['projCam']).reshape(4,4).T
d=Path(sys.argv[3])
gn={};wn={}
for k in ['ALWAYS','NEVER','LESS','LEQUAL']:
 t=image('gl'+k)
 gn[k]=t[201887].tolist()
for k in ['ALWAYS','NEVER','LESS','LEQUAL','proj','vertex','z','view','order','precise','split']:
 t=image(k+'low')+128*image(k+'high')
 wn[k]=t[201887].tolist()
print(gn,wn)

assert q.sum()==15174 and np.array_equal(a,b) and np.array_equal(c,e)
assert ((a!=c)&q).sum()==1 and (a!=c).sum()==1
assert set(idx[4243]).isdisjoint(idx[1399])
def tri(k):
 v=idx[k-1];xyz=pts[v];clip=proj@view@np.column_stack((xyz,np.ones(3))).T
 pixel=(clip[:3]/clip[3]+1)*np.array([320,180,0.5])[:,None]
 return {'id':k, 'indices':v.tolist(),'projected':pixel.T.tolist()}
report=dict(vertices=[tri(1400),tri(4244)],disagree=int((a!=c).sum()),visible=int(q.sum()),covered=int((a!=0).sum()),sample=np.argwhere(a!=c).tolist(),nativeIDs=n[201887].tolist(),reference=a[201887].tolist(),candidate=c[201887].tolist(),pairGL=gn,pairWGSL=wn,extent=f['extent'])
out=Path(__file__).with_name('result.json')
if '--record' in sys.argv:out.write_text(json.dumps(report,indent=2)+'\n')
else:assert json.loads(out.read_text())==report
