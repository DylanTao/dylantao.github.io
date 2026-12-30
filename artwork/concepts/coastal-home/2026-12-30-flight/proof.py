"""Assemble archived checks and compare the browser canvas with the GPU output."""
import json,sys,hashlib
from pathlib import Path
from PIL import Image
import numpy as np
here=Path(__file__).resolve().parent
def read(p): return json.loads(p.read_bytes())
def verify(d):
 for n in (2,3):
  row=d[str(n)]
  before=row["old"]
  after=row["new"]
  assert not before["passed"] and after["passed"]
  assert all(after["repeat"].values())
  assert [a["failedPixels"] for a in before["frames"] if a["failedPixels"]]
  assert sum(a["failedPixels"] for a in before["frames"])==(7 if n==2 else 18)
  assert after["litLimit"]==before["litLimit"]==1/1024 and after["depthLimit"]==before["depthLimit"]==1e-5
  assert len(after["frames"])==len(row["proof"])==len(row["presented"])==len(before["frames"])==6
  for a,b,count in zip(before["frames"],after["frames"],row["presented"]):
   for k in ["gl-lit","gl-depth","gpu-depth"]: assert a["hashes"][k]==b["hashes"][k]
   assert a["pose"]==b["pose"] and b["covered"]==b["gpuCovered"]>0
   assert b["litPeak"]<=after["litLimit"] and b["depthPeak"]<=after["depthLimit"]
   assert not (b["idMismatch"] or b["coverageMismatch"] or b["failedPixels"] or b["invalid"] or count)
   if b["i"]>1: assert min(b["motion"].values())>100
  assert not row["errors"]
  shots=row["shots"]
  assert len({shots[k]["sha"] for k in ["home","drag","zoom","key"]})==4
  assert shots["home"]["sha"]==shots["reset"]["sha"]==shots["pose6"]["sha"]
  assert shots["drag"]["pose"]!=shots["home"]["pose"]
  assert shots["zoom"]["pose"][3]<shots["drag"]["pose"][3]
  assert shots["key"]["pose"][1]!=shots["zoom"]["pose"][1]
  assert row["info"]["shadowEncodes"]==1 and row["info"]["shadowCopies"]==0
  assert len(row["path"])==97 and len(set(tuple(p) for p in row["path"]))>=95
  assert all(47.34<=p[2]<=48.65 for p in row["path"])
  print(after["w"],"unique frames",len(set(tuple(p)for p in row["path"])),"lit",max(a["litPeak"]for a in after["frames"]),"depth",max(a["depthPeak"]for a in after["frames"]))
def collect(root):
 d={}
 for n in (2,3):
  name="fixed"+str(n)
  base=root/name
  r=read(base/"run.json")
  r["old"]=read(root/("lamp"+str(n)+".json"))
  r["new"]=read(root/(name+".json"))
  r["presented"]=[]
  for i in range(1,7):
   raw=(base/f"{i}-gpu-rgba").read_bytes()
   assert hashlib.sha256(raw).hexdigest()==r["hashes"][i-1]["rgba"]
   pix=np.frombuffer(raw,dtype="u1").reshape(n*360,n*640,4)[::-1]
   ref=np.where(pix[:,:,3:]==0,np.array([36,57,67],dtype="u1"),pix[:,:,:3])
   image=np.asarray(Image.open(base/f"pose{i}.png").convert("RGB"))
   r["presented"].append(int(np.any(image!=ref,axis=2).sum()))
  r["path"]=[k["pose"]for k in r.pop("motion")]
  d[str(n)]=r
 verify(d)
 (root/"evidence.json").write_text(json.dumps(d,indent=2)+"\n")
 board=Image.new("RGB",(1284,724),"#243943")
 for k,s in enumerate(["home","drag","zoom","key"]):
  board.paste(Image.open(root/"fixed3"/(s+".png")).convert("RGB").resize((640,360),Image.Resampling.LANCZOS),(k%2*644,k//2*364))
 board.save(root/"orbit.webp",quality=91)
def display(root):
 j=read(root/'display.json')
 assert len(j['runs'])==2 and (j['displayLimit'],j['motionLimit'])==(1,2)
 evidence=read(root/'evidence.json')
 total=changed=0
 for n,run in enumerate(j['runs'],2):
  assert run['n']==n and not run['failures'] and len(run['rows'])==6
  assert (run['w'],run['h'])==(640*n,360*n)
  for i,f in enumerate(run['rows']):
   assert f['i']==i+1 and f['gpu']==evidence[str(n)]['hashes'][i]['rgba']
   assert f['display']['peak']<=1 and not(f['display']['alpha'] or f['display']['over'])
   if i: assert f['stale']['over']>100 and f['motion']['peak']<=2 and not (f['motion']['alpha'] or f['motion']['over'])
   if i<5:
    total+=run['w']*run['h']
    changed+=f['display']['changed']
   else: assert all(f[k]==run['rows'][0][k] for k in ['gl','gpu','raw'])
 print('display',changed,'pixels one step away out of', total)
if __name__=="__main__":
 if len(sys.argv)==2: collect(Path(sys.argv[1]))
 else:
  verify(read(here/"evidence.json"))
  display(here)
