"""Retain per-family coverage, colour and control evidence for the eight draws."""
from pathlib import Path
import base64
import csv
import json
import os
import numpy as np

root=Path(os.environ["WORK"])
run=root/os.environ["RUN"]
rows=[]
def decode(buf):
    x=np.frombuffer(buf, "<f2").reshape(384,384,4).astype(float)
    assert np.isfinite(x).all()
    return x

for group,idx in [("approach",0),("approach",2),("approach",7),("crossing",0),("crossing",16)]:
    key=group+str(idx)
    raw=json.loads((root/("raw-"+group)/"captures"/f"{idx}.json").read_text())
    assert raw["calls"]==8 and raw["triangles"]==207766
    targets=[decode(base64.b64decode(x)) for x in raw["images"][:3]]
    images=[decode((run/f"{key}-{i}.bin").read_bytes()) for i in range(5)]
    bucket=targets[1][:,:,3]
    assert np.array_equal(bucket>0,targets[0][:,:,3]>0)
    assert np.array_equal(bucket,images[1][:,:,3]), "Group labels changed"
    for family,label in enumerate(["foundation","mainland","ceiling"],1):
        mask=bucket==family
        assert mask.any()
        rgb=lambda x:x[mask,:3]
        delta=abs(rgb(targets[0])-rgb(images[0]))
        other=abs(rgb(images[3])-rgb(images[0]))
        aperture=abs(rgb(images[4])-rgb(images[0]))
        any_change=lambda e: np.any(e>0,axis=1).sum()
        rows.append([key,label,int(mask.sum()),any_change(delta),float(delta.max()),float(delta.mean()),
                     any_change(other),float(other.mean()),any_change(aperture),float(aperture.max())])
        print(*rows[-1])
        assert delta.max()<=1/1024
        if family==1:
            assert other.max()==0
        else:
            assert other.mean()>1/1024
with (run/"groups.csv").open("w",newline="") as f:
    out=csv.writer(f,lineterminator="\n")
    out.writerow(["camera","group","covered","any","peak","mae","unweathered_any","unweathered_mae","well_off_any","well_off_peak"])
    out.writerows(rows)