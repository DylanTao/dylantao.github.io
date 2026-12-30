"""All comparisons use the actual RGBA16F source, before display mapping."""
from pathlib import Path
import base64
import json
import csv
import os
import numpy as np

root=Path(os.environ["WORK"])
run=root/os.environ["RUN"]
rows=[]
for group,ids in (("approach",[0,2,7]),("crossing",[0,16])):
    for i in ids:
        key=group+str(i)
        capture=root/("raw-"+group)/"captures"
        ref=json.loads((capture/f"{i}.json").read_text())["images"]
        assert ref[0]==ref[-1]
        def image(buf):
            data=np.frombuffer(buf,"<f2").reshape(384,384,4).astype(float)
            assert np.isfinite(data).all()
            return data
        def diff(test,label,a,g,mask):
            err=np.abs(a[mask]-g[mask])
            peak=err.max(axis=1)
            print(key,label,int(mask.sum()),int((peak>0).sum()),err.mean(),peak.max())
            rows.append([key,test,label,int(mask.sum()),int((peak>0).sum()),int((peak>1/1024).sum()),format(err.mean(),".8g"),format(peak.max(),".8g")])
        for j,name in enumerate(["colour","albedo","normal","control"]):
            gl=image(base64.b64decode(ref[j%3]))
            gpu=image((run/f"{key}-{j}.bin").read_bytes())
            # Keep coverage and shading separate. Report both in the table.
            valid=(gl[:,:,3]>0)&(gpu[:,:,3]>0)
            if j==0:
                diff("isolated","coverage",gl[:,:,3:],gpu[:,:,3:],np.ones(valid.shape,dtype=bool))
                assert valid.sum()>20000
            diff("isolated",name,gl[:,:,:3],gpu[:,:,:3],valid)
            if j==2:
                diff("isolated","roughness",gl[:,:,3:],gpu[:,:,3:],valid)
        path=root/("swap-"+group)/"captures"
        if os.environ.get("SWAP")=="1":
            def frame(phase):
                return image((path/f"{i}-{phase}.hdr").read_bytes())[:,:,:3]
            assert np.array_equal(frame("first"),frame("repeat"))
            for target,control in (("first","reference"),("reference","material"),("reference","control"),("first","material")):
                diff("mirror",target+"_"+control,frame(target),frame(control),np.ones(valid.shape,dtype=bool))
with (run/"compare.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator="\n")
    w.writerow(["camera","test","value","pixels","any","over_1_1024","mae","peak"])
    w.writerows(rows)