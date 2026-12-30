import json,numpy as np,base64,os
from pathlib import Path
root=Path(os.environ['WORK'])
raw=root/'raw-approach'/'captures'
cap=json.loads((raw/'0.json').read_text())
im=lambda n:np.frombuffer(base64.b64decode(cap['images'][n]),'<f2').reshape(384,384,4).astype('f')
gl=im(0)
group=im(1)[:,:,3]
h=np.fromfile(raw/'0.hdr','<f2').reshape(384,384,4).astype('f')
z=np.fromfile(raw/'0.depth','<f4').reshape(384,384)
def gpu(k):
 p=root/'gpu'/f'approach0-{k}.bin'
 return np.fromfile(p,'<f4' if k==3 else '<f2').reshape(384,384,-1).astype('f')
depth=gpu(3)[:,:,0];diff=depth-z
import hashlib,csv
assert cap["calls"]==3 and cap["triangles"]==18044
assert cap["images"][0]==cap["images"][-1]
assert np.array_equal(gl[:,:,3],gpu(0)[:,:,3])
assert np.array_equal(group,gpu(1)[:,:,3]) and np.array_equal(group,gpu(3)[:,:,1])
assert set(np.unique(group))=={0,4,5,6}
assert all(np.isfinite(gpu(k)).all() for k in range(6))
assert all(d["uniforms"]["viewMatrix"]==cap["draws"][0]["uniforms"]["viewMatrix"] for d in cap["draws"])
rows=[]
def score(name,test,a,b,m):
    d=abs(a[m]-b[m]).max(1)
    row=[name,test,int(m.sum()),int(np.sum(d>0)),int(np.sum(d>1/1024)),float(d.max(initial=0))]
    print(*row)
    rows.append(row)
for j,name in [(4,"dry"),(5,"tideline"),(6,"glass")]:
    for k,label in enumerate(["linear","albedo","normal_roughness"]):
        score(name,label,im(k),gpu(k),group==j)
    score(name,"dielectric",gpu(0),gpu(4),group==j)
    score(name,"no_runup",gpu(0),gpu(5),group==j)
seated=np.fromfile(raw/"0-seated.hdr","<f2").reshape(h.shape).astype('f')
sz=np.fromfile(raw/"0-seated.depth","<f4").reshape(z.shape)
g=group==6
for k,rgb,d in [("original",h,z),("seated",seated,sz)]:
    owned=g&(gl==rgb).all(2)&(abs(depth-d)<=1/16777215)
    score(k,"glass",rgb,gpu(0),owned)
    score(k,"dielectric",rgb,gpu(4),owned)
    print(k,"mesh samples passing depth only",int((g&(abs(depth-d)<=1/16777215)).sum()))
score("full","reseat",h,seated,np.ones_like(g))
with (root/"samples.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator="\n")
    w.writerow(["area","test","samples","any","over_1_1024","peak"])
    w.writerows(rows)
for n in ["surfAtlas","surfLine"]:
    print(n,hashlib.sha256(base64.b64decode(cap["maps"][n]["data"])).hexdigest())
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
fig=plt.figure(figsize=(12,4.9),dpi=118,facecolor="#f5f3ee")
grid=fig.add_gridspec(1,3,left=.02,right=.98,bottom=.14,top=.86,wspace=.045)
def display(a):return np.clip(a[::-1,:,:3],0,1)**(1/2.2)
for i,(a,name) in enumerate([(h,"Original closure"),(seated,"Closure below the bowl"),(gpu(0),"Three isolated draws in WebGPU")]):
    ax=fig.add_subplot(grid[0,i])
    ax.imshow(display(a),interpolation="nearest")
    ax.axis("off")
    ax.set_title(name,loc="left",fontsize=12,weight="bold",color="#173642")
fig.text(.02,.067,"One inspection camera above the pool · 384 × 384 linear captures · same display curve for each view",size=10,color="#284b50")
fig.savefig(root/"pool.png")
