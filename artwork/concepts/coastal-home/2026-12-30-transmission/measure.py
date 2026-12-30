"""Compare the complete list of surface probes against the reference glass."""
import csv,json,sys
from pathlib import Path
import numpy as np
root=Path(sys.argv[1])
frames=json.loads((root/'frames.json').read_text())
assert not frames["errors"] and len(frames["data"])==(1 if frames["data"][0].get("crop") else 2)
rows=[]
records=[]
for i,m in enumerate(frames["data"]):
    def read(name,cols=4):
        a=np.fromfile(root/f"{i}-{name}.bin",dtype="<f4").reshape(-1,cols)
        assert np.isfinite(a).all(),name
        return a
    def compare(name,a,b):
        assert a.shape==b.shape
        d=np.max(abs(a-b),axis=1)
        rows.append([i,name,len(a),np.sum(d!=0),np.sum(d>1/1024),np.max(d,initial=0)])
    for a,b in [("full","after"),("full","restored"),("both","return"),("full","both")]:
        compare(a+"_"+b,read(a),read(b))
        compare(a+"_"+b+"_z",read(a+"Z",1),read(b+"Z",1))
    for l in range(10):
        compare("mip"+str(l),read("bothMip"+str(l)),read("returnMip"+str(l)))
    f=read("fields",40)
    if not len(f):
        continue
    assert len(f)==sum(o["coverage"] for o in m["objects"])
    gl,ctrl=f[:,32:36],f[:,36:40]
    wg,off=read("replayboth",12),read("replaynoRefracted",12)
    compare("glass",gl,wg[:,:4])
    compare("control",ctrl,off[:,:4])
    compare("response",gl-ctrl,wg[:,:4]-off[:,:4])
    a,b=read("rebuiltboth",12),read("rebuiltnoRefracted",12)
    compare("rebuilt",gl,a[:,:4])
    compare("rebuilt_control",ctrl,b[:,:4])
    compare("rebuilt_response",gl-ctrl,a[:,:4]-b[:,:4])
    iso=read("isolated")
    if "passChecks" in m:
        pilot=read("pilot")
        compare("probe_change",gl,pilot)
        compare("pilot_wg",pilot,wg[:,:4])
        for probe in ["scoped","unscoped"]:
            pairs=[r for r in m["passChecks"] if r["unscoped"]==(probe=="unscoped")]
            counts=np.array([len(r["changed"]) for r in pairs])
            rows.append([i,probe+"_mips",len(pairs)*10,int(counts.sum()),int(counts.sum()),int(counts.max())])
    compare("isolated_native",iso,gl)
    compare("isolated_wg",iso,wg[:,:4])
    compare("isolated_rebuilt",iso,a[:,:4])
    for oid,obj in enumerate(m["objects"]):
        k=f[:,0]==oid
        if k.any():
            compare(f"{oid}_native_wg",gl[k],wg[k,:4])
            compare(f"{oid}_isolated_wg",iso[k],wg[k,:4])
            compare(f"{oid}_native_rebuilt",gl[k],a[k,:4])
            compare(f"{oid}_isolated_rebuilt",iso[k],a[k,:4])
    for j,row in enumerate(f):
        oid,x,y=map(int,row[:3])
        records.append([i,oid,m["objects"][oid]["material"],x,y,*wg[j,8:],*gl[j],*wg[j,:4],*ctrl[j],*off[j,:4],*a[j,:4],*b[j,:4],*iso[j],row[11],row[19]])
def csvout(file,header,rows):
    with (root/(file+".csv")).open("w",newline="") as f:
        w=csv.writer(f,lineterminator="\n")
        w.writerow(header.split());w.writerows(rows)
csvout("summary","view test samples changed fails max",rows)
csvout("rays","view id material x y u v lod distance gl_r gl_g gl_b gl_a wg_r wg_g wg_b wg_a offgl_r offgl_g offgl_b offgl_a offwg_r offwg_g offwg_b offwg_a new_r new_g new_b new_a offnew_r offnew_g offnew_b offnew_a iso_r iso_g iso_b iso_a roughness thickness",records)
print(len(records),"records")
