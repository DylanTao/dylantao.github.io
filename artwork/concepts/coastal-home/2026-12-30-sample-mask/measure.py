"""Reconstruct direct shelf contribution only after all sample identity checks."""
import numpy as np,sys,json,csv
from pathlib import Path
p=Path(sys.argv[1])
m=json.loads((p/"frames.json").read_text())
assert not m["errors"]
frame=m["data"][0]
energy=np.array(next(o["lamp"]["radiance"] for o in frame["draws"] if o["lamp"]),dtype="f4")
a=lambda k:np.fromfile(p/f'0-{k}.bin',"<f4").reshape(-1,4)
half=lambda x:x.astype('f2').astype('f4')
dark16=np.stack([a(f"sample16q{k}Mip0")*4 for k in range(4)])
dark32=np.stack([a(f"sample32q{k}Mip0")*4 for k in range(4)])
ref=a("blackOpaqueMip0")
lit=a("bothOpaqueMip0")
rows=[]
def check(name,x,y):
 d=abs(x-y).max(axis=-1)
 assert np.isfinite(d).all()
 print(name,d.shape,int((d!=0).sum()),int((d>1/1024).sum()),float(d.max()))
 rows.append([name,int(d.size),int((d!=0).sum()),int((d>1/1024).sum()),float(d.max())])
 return d
stable=check("restore",ref,a("sampleEndMip0"))
raw=check("isolated16",ref,half(dark16.mean(0)))
matched=check("isolated32",dark16,half(dark32))
for k in [16,32]:
 src=dark16 if k==16 else dark32
 print(k,'min',src.min(axis=(0,1)),'max',src.max(axis=(0,1)))
if not (p/"0-membership.bin").exists():sys.exit(0)
bits=np.rint(4*a("membership")[:,3]).astype(int)
mask=(bits[None,:,None]>>np.arange(4)[:,None,None])&1
target=mask.sum(0)[:,0]>0
print('target pixels',target.sum())
assert target.sum()==259 and not stable.any()
for v in [raw,matched]:
 print("inside strip",np.sum(v[...,target]!=0),np.max(v[...,target]))
tx=np.where(half(dark32)>dark32,np.nextafter(dark32.astype("f2"),np.float16(-np.inf)),half(dark32))
assert not check("store_trunc",dark16,tx).any()
assert not check("unlit",ref,a("control")).any()
assert not check("repeat",a("recon"),a("repeat")).any()
assert not check("direct",lit,a("recon")).any()
assert not check("depth",a("fullZ").reshape(-1,1),a("darkZ").reshape(-1,1)).any()
for key,key2 in [('full','both'),('full','return'),('full','restored'),('dark','blackAgain')]:
 assert not check(key+"_"+key2,a(key),a(key2)).any()
for name in ["both","black"]:
 for l in range(10):
  for stage in ["OpaqueMip","Mip"]:
   read=lambda n:np.fromfile(p/f'0-{n}{stage}{l}.bin','f4')
   assert np.array_equal(read(name),read("return" if name=="both" else "blackAgain"))
surface=check("combined",a("bothMip0"),half(a("combinedMip0")))
glass=check("glass",a("fields").reshape(-1,40)[:,32:36],np.fromfile(p/'0-rebuiltcombined.bin','f4').reshape(-1,12)[:,:4])
impact=check("impact",a("fields").reshape(-1,40)[:,32:36],a("without"))
normal=[q for q in frame['passChecks'] if not q["unscoped"]]
assert len(normal)==104 and not any(q['changed'] for q in normal)
with (p/'metrics.csv').open('w',newline='') as f:
 w=csv.writer(f,lineterminator="\n");w.writerow("test values changed misses peak".split());w.writerows(rows)
assert (impact>1/1024).sum()>=100 and max(glass)<=1/1024 and max(surface)<=1/1024
