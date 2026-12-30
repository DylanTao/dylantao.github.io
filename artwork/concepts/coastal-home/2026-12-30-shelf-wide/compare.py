from pathlib import Path
import sys,json,base64,hashlib
a,b=(Path(r)/'trial/measurement/captures' for r in sys.argv[1:3])
sha=lambda b:hashlib.sha256(b).hexdigest()
def get(d,width):
 m=json.loads((d/'frames.json').read_text())
 assert not m['errors']
 f=m['data'][0]; c=f['surface'].pop('shadow')
 assert [c[k] for k in ('x','y','width','height')]==[2048-width,1280,width,512]
 blob=base64.b64decode(c['bytes'],validate=True)
 assert len(blob)==width*512*4
 return f,blob,m
old,s,m=get(a,832)
new,t,n=get(b,896)
y=b''.join(t[(896*j+64)*4:(896*j+896)*4] for j in range(512))
fields=[k for k in new if new[k]!=old.get(k)]
out=dict(earlier=sha(s),overlap=sha(y),wider=sha(t),changed=fields,meta=[k for k in n if k!='data' and n[k]!=m.get(k)])
print('matched depth',s==y,'changed fields',fields,'top',out['meta'])
assert old['projCam']==new['projCam'] and old['seconds']==new['seconds']
for key in fields:
 if key=='draws':print(key,[(i,[k for k in d if d[k]!=old['draws'][i][k]]) for i,d in enumerate(new[key]) if d!=old[key][i]][:8])
 elif isinstance(new[key],dict):print(key,[k for k in new[key] if old[key].get(k)!=new[key].get(k)][:10])
 else:print(key,str(old[key])[:40],str(new[key])[:40])
out['files']={}
for pattern in ('0-xyz*','0-idx*','0-sampleIds*','0-sample32q*','0-sample16q*','0-blackOpaqueMip0.bin','0-bothOpaqueMip0.bin'):
 names=sorted(f.name for f in a.glob(pattern))
 assert names and names==sorted(f.name for f in b.glob(pattern))
 changed=[k for k in names if (a/k).read_bytes()!=(b/k).read_bytes()]
 print(pattern,len(names),len(changed),changed[:6])
 out['files'][pattern]=dict(total=len(names),changed=changed)
import numpy as np
assert s==y
assert set(fields)<=set(('preflight','surface','draws'))
assert len(new['draws'])==len(old['draws'])
out['camera']={k:new[k] for k in ('eye','focus','projCam','seconds','w','h','extent')}
out['controller']=[u['hashes']['controller.mjs'] for u in (m,n)]
out['fresh_hashes']=n['hashes']
out['changed_uniforms']=[k for k in new['surface'] if old['surface'][k]!=new['surface'][k]]
out['probes']=[]
for v in (old,new):
 q=base64.b64decode(v['surface']['slfCoefficients'])
 out['probes'].append(sha(q))
def draws(base,data):
 rows=[]
 for d in data['draws']:
  i=d['id']
  g={k:v for k,v in d.items() if k!='id'}
  for k in ('idx','xyz'):g[k]=sha((base/f'0-{k}{i}.bin').read_bytes())
  rows.append(sha(json.dumps(g,sort_keys=True).encode()))
 return rows
u,v=draws(a,old),draws(b,new)
print('same hashed geometry',sorted(u)==sorted(v))
out['unordered_geometry']=sorted(u)==sorted(v)
out['draw_count']=len(u)
def ids(root):
 return (np.stack([np.fromfile(root/f'0-sampleIds{j}Mip0.bin','<f4').reshape(-1,4)[:,0]*4-1 for j in range(4)],axis=1)).astype(int)
i,j=ids(a),ids(b)
out['changed_draw_ids']=int((i!=j).sum())
# Check identities independently of render order by hashing mesh, material and state.
mapping={val:k for k,val in enumerate(sorted(set(u+v)))}
def canon(ordered,index):return np.array([mapping[x] for x in ordered]+[-1])[index]
out['changed_surface_samples']=int((canon(u,i)!=canon(v,j)).sum())
assert not out['changed_surface_samples']
out['native']={}
for live,repeat in [('black','blackAgain'),('both','return')]:
 def buf(directory,key):return np.fromfile(directory/('0-'+key+'OpaqueMip0.bin'),'<f4').reshape(-1,4)
 z=buf(b,live)
 e=abs(z-buf(a,live)).max(1)
 r=abs(z-buf(b,repeat)).max(1)
 out['native'][live]=dict(delta=int((e>0).sum()),peak=float(e.max()),repeat=int((r>0).sum()),repeat_peak=float(r.max()),hash=sha(z.tobytes()))
 print(live,out['native'][live])
assert all(q['repeat']==0 for q in out['native'].values())
if '--record' in sys.argv:Path(__file__).with_name('overlap.json').write_text(json.dumps(out,indent=2)+'\n')
else:assert out==json.loads(Path(__file__).with_name('overlap.json').read_text())
