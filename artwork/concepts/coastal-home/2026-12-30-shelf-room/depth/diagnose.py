"""Offline triangle coverage and provenance check for the room's cross-API ownership miss."""
from pathlib import Path
import sys, hashlib,json
import numpy as np
root = Path(sys.argv[1])
p=root/'trial/measurement/captures'
q=root/'opal/captures'
files={}
def get(path):
 data=path.read_bytes()
 files[str(path.relative_to(root)).replace('\\','/')]=hashlib.sha256(data).hexdigest()
 return data
def read(path,name,fmt='<f4'):
 return np.frombuffer(get(path/f'0-{name}.bin'),fmt)
def fetch(path):
 f=json.loads(get(path/'frames.json'))['data'][0]
 native=4*np.stack([read(path,f'sampleIds{i}Mip0').reshape(-1,4)[:,0] for i in range(4)],1)-1
 wg=read(path,'identity').reshape(-1,4)*4-1
 raw=4*np.stack([read(path,f'sample32q{i}Mip0').reshape(-1,4)[:,:3] for i in range(4)],1)
 return f,native,wg,raw
f,gl,wg,raw=fetch(p)
g,gl2,wg2,raw2=fetch(q)
assert np.array_equal(np.argwhere(gl!=wg),np.argwhere(gl2!=wg2))
assert np.array_equal(f['projCam'],g['projCam'])
assert gl.shape==wg.shape==(640*360,4)
pairs=np.argwhere(gl!=wg)
assert len(pairs)==2
rail,wing=np.unique(gl[gl!=wg]).item(),np.unique(wg[gl!=wg]).item()
rail=int(rail); wing=int(wing)
def geom(i):
 d=f['draws'][i]
 assert d==g['draws'][i] and d['side']==2 and d['instances']==1 and d['id']==i
 x=read(p,f'xyz{i}').reshape(-1,3)
 t=read(p,f'idx{i}','<u4')[d['start']:d['start']+d['count']].reshape(-1,3)
 assert np.array_equal(x,read(q,f'xyz{i}').reshape(-1,3)) and np.array_equal(t,read(q,f'idx{i}','<u4')[d['start']:d['start']+d['count']].reshape(-1,3))
 return d,x,t
G={i:geom(i) for i in [rail,wing]}
def project(i,method):
 d,x,t=G[i]; typ=np.float64 if method=='double' else np.float32
 v=np.column_stack((x,np.ones(len(x)))).astype(typ)
 for mat in (d['view'],f['projCam']):
  m=np.array(mat,dtype=typ).reshape(4,4)
  if method in ['double','matmul','clip','reciprocal']: v=v@m
  else:
   terms=[v[:,j:j+1]*m[j] for j in range(4)]
   v=sum(terms) if method=='ltr' else sum(terms[::-1]) if method=='rtl' else (terms[0]+terms[1])+(terms[2]+terms[3])
 assert v[:,3].min()>0
 out=((v[:,:3]/v[:,3:4]*.5+.5)*np.array([640,360,1],dtype=typ)).astype(float)
 if method=='clip': out[:,2]=((v[:,2]+v[:,3])*.5)/v[:,3]
 if method=='reciprocal': out[:,2]=((v[:,2]+v[:,3])*.5)*(1/v[:,3])
 return out[t]
def cross(a,b):return a[...,0]*b[...,1]-a[...,1]*b[...,0]
offsets=np.array([[3,1],[7,3],[1,5],[5,7]])/8
def bary(P,A):
 B=np.roll(A,-1,axis=-2)-A
 d=cross(B,P[...,None,:]-A)
 area=cross(B[...,0,:],B[...,1,:])
 with np.errstate(invalid='ignore',divide='ignore'):
  return np.min(d*np.sign(area[...,None])/np.linalg.norm(B,axis=-1),axis=-1),d/area[...,None]
def snaps(T,bits=8):
 return np.rint(T*2**bits)/2**bits if bits else T
def raster(T,bits=8,off=offsets):
 A=snaps(T[:,:,:2],bits)
 a=np.floor(A.min(1)).astype(int)
 b=np.ceil(A.max(1)).astype(int)
 a=np.maximum(a,bounds[0]); b=np.maximum(a,np.minimum(b,bounds[1]))
 dx,dy=(b-a).T
 size=dx*dy*4
 i=np.repeat(np.arange(len(A)),size)
 rel=np.arange(size.sum())-np.repeat(size.cumsum()-size,size)
 col=a[i,0]+rel//4%dx[i]
 row=a[i,1]+rel//4//dx[i]
 s=rel%4
 P=np.stack([col,row],axis=1)+off[s]
 dist,w=bary(P,A[i])
 valid=dist>0
 dep=np.full(gl.shape,np.inf)
 z=np.sum(np.roll(T[i,:,2],1,axis=1)*w,axis=-1)
 np.minimum.at(dep,(col[valid]+640*row[valid],s[valid]),z[valid])
 return dep
W=project(wing,'double')
bounds=np.floor(W[:,:,:2].min((0,1))).astype(int), np.ceil(W[:,:,:2].max((0,1))).astype(int)
rows=[]
for name,mode,bits,off in [('double','double',8,offsets),('noSnap','double',0,offsets),('matmul','matmul',8,offsets),('clip','clip',8,offsets),('reciprocal','reciprocal',8,offsets),('wrongPattern','double',8,offsets[::-1])]:
 A=raster(project(rail,mode),bits,off);B=raster(project(wing,mode),bits,off)
 both=np.isfinite(A)&np.isfinite(B)
 vis=both&np.isin(gl,[wing,rail])
 r=dict(name=name,both=int(both.sum()),visible=int(vis.sum()),disputed=[dict(rail=float(A[j,s]),wing=float(B[j,s]),railAdvantage24=float((B[j,s]-A[j,s])*2**24)) for j,s in pairs if both[j,s]])
 only_a=np.isfinite(A)&~np.isfinite(B)
 only_b=np.isfinite(B)&~np.isfinite(A)
 region=np.zeros(gl.shape,bool)
 region.reshape(360,640,4)[bounds[0][1]:bounds[1][1],bounds[0][0]:bounds[1][0]]=True
 r['outsidePair']={'gl_rail_without_coverage':int(((gl==rail)&region&~np.isfinite(A)).sum()),'gl_wing_without_coverage':int(((gl==wing)&region&~np.isfinite(B)).sum()),'rail':int((only_a&(gl==rail)).sum()),'wing':int((only_b&(gl==wing)).sum())}
 for label,t in [('continuous',lambda z:z),('24unorm',lambda z:np.rint(z*(2**24-1))),('float32',lambda z:z.astype('f4'))]:
  ra,gu=t(A),t(B)
  outcome=np.where(ra<gu,rail,wing)
  r[label]=dict(ties=int((vis&(ra==gu)).sum()),errorsGL=int(((gl!=outcome)&vis).sum()),errorsWG=int(((wg!=outcome)&vis).sum()),disputed=[int(outcome[j,s]) for j,s in pairs])
 rows.append(r)
 print(name,r['continuous'],r['float32'])
 if name=='double':
  assert r['outsidePair']['gl_rail_without_coverage']==r['outsidePair']['gl_wing_without_coverage']==0
  assert vis.sum()==both.sum() and vis.sum()>0
  assert np.array_equal(np.argwhere((gl!=wg)&both),pairs)
  assert r['continuous']['errorsGL']==0 and r['continuous']['errorsWG']==len(pairs)
  a,b=B[vis],A[vis]
  overlap={'rail':int((gl[vis]==rail).sum()),'wing':int((gl[vis]==wing).sum()),'withinOneStep':int((abs(a-b)<2**-24).sum())}
  for j,k in pairs:
   assert gl2[j,k]==rail and wg2[j,k]==wing
   for IDs,c in [(gl,raw),(gl2,raw2)]:
    assert (IDs[j]==rail).sum()>1 and (IDs[j]==wing).sum()>0
    assert np.all(c[j,IDs[j]==rail]==c[j,k])
    assert np.all(abs(c[j,IDs[j]==wing]-c[j,k]).max(1)>1/1024)
assert rows[-1]['continuous']['errorsGL']>len(pairs)
result=dict(view=[640,360],samples=gl.size,sourceDraws=[{k:G[i][0][k] for k in ['id','object','skin','func','count']} for i in G],nativeChangesBetweenRuns=int((gl!=gl2).sum()),priorWebGPUChangesBetweenRuns=int((wg!=wg2).sum()),disputed=[dict(pixel=int(j),sample=int(s),native=int(gl[j,s]),webgpu=int(wg[j,s])) for j,s in pairs],overlap=overlap,tests=rows,sha256=files)
print(overlap)
out=json.dumps(result,indent=2,allow_nan=False)
if '--record' in sys.argv:
 Path(__file__).with_name('result.json').write_text(out+'\n')
else:
 assert result==json.loads(Path(__file__).with_name('result.json').read_text())
