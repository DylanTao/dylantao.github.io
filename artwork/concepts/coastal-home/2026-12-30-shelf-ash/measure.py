"""Draw-scoped controls. Explicitly retain unresolved samples after hardware resolve."""
import base64,csv,hashlib,json,sys
from pathlib import Path
import numpy as np

base,run=map(Path,sys.argv[1:3])
read=lambda key: np.fromfile(base/f"0-{key}.bin","<f4").reshape(-1,4)
sha=lambda data:hashlib.sha256(data).hexdigest()
m=json.loads((base/"frames.json").read_text())
assert not m["errors"]
f,=m["data"]
draws=f["draws"]
lamp,=[i for i,d in enumerate(draws) if d["lamp"]]
wood,=[i for i,d in enumerate(draws) if d["object"]=="core_private_bar__honey_ash"]
brass,=[i for i,d in enumerate(draws) if d["object"]=="Cube690" and d["name"]=="brushed brass"]
tags=4*read("identity")-1
strip=(tags==lamp).any(1)
opal=tags==lamp
ash=strip[:,None]&(tags==wood)
covered=strip&(opal|ash).all(1)
old=opal.all(1)
expanded=covered&~old
next_limit=strip&(opal|ash|(tags==brass)).all(1)
assert [int(x.sum()) for x in (strip,opal,ash,covered,old,expanded,next_limit)]==[259,638,367,246,64,182,252]
native=4*np.stack([read(f"sampleIds{i}Mip0")[:,0] for i in range(4)],1)-1
assert np.array_equal(native[strip],tags[strip])
assert np.array_equal((read("blackOpaqueMip0")!=read("bothOpaqueMip0")).any(1),strip)
for a,b in [("blackOpaqueMip0","sampleEndMip0"),("blackOpaqueMip0","blackAgainOpaqueMip0"),("bothOpaqueMip0","returnOpaqueMip0"),("full","restored"),("fullZ","darkZ")]:
    assert np.array_equal(read(a),read(b))
checks=[q for q in f["passChecks"] if not q["unscoped"]]
assert len(checks)==104 and all(not q["changed"] for q in checks)
hits=(abs(read("fields").reshape(-1,40)[:,32:36]-read("without")).max(1)>1/1024).sum()
assert hits>=100
program=f["wood"]
u=program["values"]
assert all(u[k]==v for k,v in f["surface"]["values"].items() if k not in ("diffuse","emissive","roughness"))
assert u['arrivalTread']==False and set(program['bindings'])=={'position','color','normal'}
assert np.all(np.array(program['attrs']['color'])==1)
probe=json.loads((run/'probes.json').read_text())
def geometry(role,i):
    d=draws[i]
    return dict(draw=i,material=d["name"],count=d["count"],streams={k:sha((base/f"0-{k}{d['id']}.bin").read_bytes()) for k in ["xyz","idx"]})
info={"cache":probe["signature"],"scoped":len(checks),"changed_glass":int(hits),"outside_id_differences":int((native[~strip]!=tags[~strip]).sum()),"geometry":{role:geometry(role,i) for role,i in [("wood",wood),("lamp",lamp),("brass",brass)]},"bindings":program["bindings"],"uniforms":{k:u[k] for k in ["arrivalTread","diffuse","roughness","envMapIntensity","ior","metalness","specularIntensity","emissive"]},"shader_hashes":[sha(raw.encode()) for raw in program["shaders"]],"texture_hashes":{k:sha(base64.b64decode(f["surface"][k]["bytes"])) for k in ["pmrem","shadow"]},"normal_hash":sha(np.array(program['attrs']['normal'],'<f4').tobytes()),"draws":len(draws),"output_hashes":{}}
ref=4*np.stack([read(f"sample32q{i}Mip0")[:,:3] for i in range(4)],1)
stored=4*np.stack([read(f"sample16q{i}Mip0")[:,:3] for i in range(4)],1)
def truncate(v):
    h=v.astype("f2")
    return np.where(h>v,np.nextafter(h,np.float16(-np.inf)),h).astype("f4")
assert np.array_equal(truncate(ref),stored)
rows=[]
def compare(mode,key,x,y):
    e=abs(x-y).max(axis=-1)
    assert np.isfinite(e).all()
    rows.append([mode,key,e.size,int(np.sum(e>0)),int(np.sum(e>1/1024)),float(e.max()),float(e.mean())])
    return e
for mode in ["results","Fine","Coarse"]:
    path=run/mode
    info["output_hashes"][mode]={file.name:sha(file.read_bytes()) for file in sorted(path.glob("shader-*.bin"))}
    load=lambda k:np.fromfile(path/f"shader-{k}.bin","<f4").reshape(-1,4)
    samples=np.fromfile(path/"shader-samples.bin","<f4").reshape(-1,4,3)
    compare(mode,"opal",samples[opal],ref[opal])
    e=compare(mode,"wood",samples[ash],ref[ash])
    compare(mode,"stored_wood",truncate(samples[ash]),stored[ash])
    if mode=="results":
        bad=np.argwhere(ash)[e>1/1024]
        info["failed_sample_xy_slot"]=[[int(i%640),int(i//640),int(q)] for i,q in bad]
    for state,tag,again in [("dark","blackOpaqueMip0","restore"),("lit","bothOpaqueMip0","repeat")]:
        image=load(state)
        assert np.array_equal(image,load(again))
        assert not compare(mode,state+"_alpha",image[strip,3:],(opal|ash).mean(1)[strip,None]).any()
        for label,mask in [("prior",old),("new",expanded),("together",covered)]:
            compare(mode,state+"_"+label,image[mask],read(tag)[mask])
    compare(mode,"response",(load("lit")-load("dark"))[covered],(read("bothOpaqueMip0")-read("blackOpaqueMip0"))[covered])
with (run/"score.csv").open("w",newline="") as out:
    w=csv.writer(out,lineterminator="\n")
    w.writerow("mode test values different over_1_1024 peak mean".split())
    w.writerows(rows)
(run/"evidence.json").write_text(json.dumps(info,indent=2)+"\n")
for row in rows:
    if row[0]=="results": print(*row)
if "--strict" in sys.argv and any(row[4] for row in rows if row[0]=="results"):
    raise SystemExit("Retain the failed wood sample comparison.")
