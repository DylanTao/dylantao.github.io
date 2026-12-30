"""Evaluate independent shelf emission across the full transmission map and glassware records."""
import csv,json,sys
import numpy as np
from pathlib import Path
base=Path(sys.argv[1])
source=json.loads((base/"frames.json").read_text())
frame=source['data'][0]
records=[]
def data(key,cols=4):
    a=np.fromfile(base/f"0-{key}.bin","<f4").reshape(-1,cols)
    assert np.isfinite(a).all()
    return a
def score(name,a,b):
    assert a.shape==b.shape
    d=abs(a-b).max(axis=1)
    records.append([name,len(a),int((d>0).sum()),int((d>1/1024).sum()),float(d.max()),float(d.mean())])
    return d
for a,b in [('full','both'),('full','after'),('full','return'),('full','restored'),('dark','blackAgain')]:
    score(a+'_'+b,data(a),data(b))
    score(a+'_'+b+'_depth',data(a+'Z',1),data(b+'Z',1))
score('intervention_depth',data('darkZ',1),data('fullZ',1))
for k in range(10):
    for a,b in [('both','return'),('black','blackAgain')]:
        score(a+'_mip'+str(k),data(a+'Mip'+str(k)),data(b+'Mip'+str(k)))
f=data("fields",40)
gl=f[:,32:36]
gloff=data("without")
delta=score("shelf_effect",gl,gloff)
score("background_effect",data("bothMip0"),data("blackMip0"))
for k in ["replayboth","replayblack","rebuiltboth","rebuiltblack"]:
    score(k,gl if k.endswith("both") else gloff,data(k,12)[:,:4])
for name in ['alone','opaque','whole','nativeopaque','nativewhole','rear']:
    rebuilt=data("rebuilt"+name,12)[:,:4]
    score(name+"_map",data("bothMip0"),data(name+"Mip0"))
    score(name,gl,rebuilt)
    score(name+"_response",gl-gloff,rebuilt-data("rebuiltblack",12)[:,:4])
    for group in np.unique(f[:,0]):
        m=f[:,0]==group
        score(name+str(int(group)),gl[m],rebuilt[m])
        if name=="whole":score('effect'+str(int(group)),gl[m],gloff[m])
with (base/"metrics.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator="\n")
    w.writerow("test samples different above_1_1024 max mean".split());w.writerows(records)
    for r in records:
        if r[2]:print(*r)
