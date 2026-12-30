"""Native comparisons are confined to this scorer. No native radiance enters the material pass."""
from pathlib import Path
import base64, csv, hashlib, json, sys
import numpy as np

root,run = map(Path,sys.argv[1:3])
manifest = json.loads((root/'frames.json').read_text())
assert not manifest['errors']
frame, = manifest['data']
draws = frame['draws']
lamp, = [i for i,d in enumerate(draws) if d['lamp']]
ash, = [i for i,d in enumerate(draws) if d['object']=='core_private_bar__honey_ash']
brass, = [i for i,d in enumerate(draws) if d['name']=='brushed brass' and d['object']=='Cube690']
extra={}
for key,obj,count in [('rail','core_facade__dark_bronze',4),('door','core_facade_door_lounge_1',12),('cloth','library-upper__linen',3)]:
    index,=[i for i,d in enumerate(draws) if d['object']==obj]
    extra[key]=(index,count)
    assert set(frame[key]['bindings'])=={'normal','color','position'}
    assert np.all(np.array(frame[key]['attrs']['color'])==1)
    assert frame[key]['values']['contactEnabled']==0
controls = [c for c in frame['passChecks'] if not c['unscoped']]
assert len(controls)==104 and not any(c['changed'] for c in controls)
u = frame['brass']['values']
wood = frame['wood']['values']
for key in ('modelMatrix','modelViewMatrix','normalMatrix','roughness','metalness','diffuse'):
    assert u[key]!=wood[key]
for key in set(u).intersection(wood)-set(['modelMatrix','modelViewMatrix','normalMatrix','roughness','metalness','diffuse']):
    assert u[key]==wood[key],key
assert set(frame['brass']['bindings'])=={'normal','color','position'}
assert np.all(np.array(frame['brass']['attrs']['color'])==1)
assert not u['contactEnabled'] and u["envMapIntensity"] == 1
gate = 1/1024
read=lambda folder,name:np.fromfile(folder/(name+".bin"),"<f4").reshape(-1,4)
raw=lambda name:read(root,"0-"+name)
result=lambda name:read(run/version,"shader-"+name)
ids=raw("identity")*4-1
native_ids=np.stack([raw(f'sampleIds{i}Mip0')[:,0] for i in range(4)],1)*4-1
strip = (ids==lamp).any(1)
assert np.array_equal(ids[strip],native_ids[strip])
assert np.array_equal(ids==lamp,native_ids==lamp)
wood_sel=strip[:,None]&(ids==ash)
brass_sel=strip[:,None]&(ids==brass)
prior=strip & ((ids==lamp)|(ids==ash)|(ids==brass)).all(1)
together=strip
added=together & ~prior
assert [int(k.sum()) for k in (strip,wood_sel,brass_sel,prior,together,added)]==[259,367,12,252,259,7]
for a,b in [("blackOpaqueMip0","sampleEndMip0"),("full","restored"),("fullZ","darkZ")]:
    assert np.array_equal(raw(a),raw(b))
for source,check in [("black","blackAgain"),("both","return")]:
    for stage in ["OpaqueMip","Mip"]:
        for i in range(10):
            assert np.array_equal((root/f"0-{source}{stage}{i}.bin").read_bytes(),(root/f"0-{check}{stage}{i}.bin").read_bytes())
off,on = raw("blackOpaqueMip0"),raw("bothOpaqueMip0")
assert np.array_equal((off!=on).any(1),strip)
impact=int(((abs(raw("fields").reshape(-1,40)[:,32:36]-raw("without"))).max(1)>gate).sum())
assert impact>=100
original=lambda n: np.stack([raw(f'sample{n}q{i}Mip0')[:,:3]*4 for i in range(4)],1)
surface,stored=original(32),original(16)
def truncate(x):
    h=x.astype('f2')
    return np.where(h>x,np.nextafter(h,np.float16(-np.inf)),h).astype('f4')
assert np.array_equal(truncate(surface),stored)

out=[]
def test(name,p,q):
    e=abs(p-q).max(-1)
    assert np.isfinite(e).all()
    out.append((version+"_"+name,e.size,int((e>0).sum()),int((e>gate).sum()),float(e.max()),float(e.mean())))
    print(*out[-1])
    return e
for key,(i,n) in extra.items():
    assert (strip[:,None] & (ids==i)).sum()==n
assert strip.sum()*4==(ids==lamp).sum()+wood_sel.sum()+brass_sel.sum()+sum(n for i,n in extra.values())
before={}
for version in ('results','sheen'):
    pred=np.fromfile(run/version/"shader-samples.bin","<f4").reshape(-1,4,3)
    not_cloth=(ids!=extra['cloth'][0])&strip[:,None]
    if version=='results':
        before=pred[not_cloth]
    else:
        assert np.array_equal(before,pred[not_cloth])
    for key,sel in [('opal',ids==lamp),('wood',wood_sel),('brass',brass_sel)]+[(k,strip[:,None]&(ids==i)) for k,(i,n) in extra.items()]:
        d=test(key,pred[sel],surface[sel])
        test(key+'_truncated',truncate(pred[sel]),stored[sel])
        if key=='wood': failed=np.argwhere(sel)[d>gate].tolist()
    for key,again,ref in [('dark','restore',off),('lit','repeat',on)]:
        candidate=result(key)
        assert np.array_equal(candidate,result(again))
        assert np.array_equal(candidate[strip,3],np.ones(strip.sum()))
        for subset,name in [(prior,"prior"),(added,"new"),(together,"together")]:
            test(key+"_"+name,candidate[subset],ref[subset])
    test("response",(result('lit')-result('dark'))[together],(on-off)[together])
with (run/'metrics.csv').open('w',newline='') as fh:
    writer=csv.writer(fh,lineterminator='\n')
    writer.writerow(('test','count','different','over_1_1024','peak','mean'))
    writer.writerows(out)
sha=lambda b:hashlib.sha256(b).hexdigest()
info=dict(cache=json.loads((run/"probes.json").read_text())["signature"],checks=len(controls),glass_response=impact,
    draw_count=len(draws),geometry={name:dict(draw=j,object=draws[j]['object'],**{k:sha((root/f"0-{k}{draws[j]['id']}.bin").read_bytes()) for k in ("xyz","idx")}) for j,name in [(lamp,"opal"),(ash,"wood"),(brass,"brass")]+[(i,k) for k,(i,n) in extra.items()]},
    materials={key:dict(uniforms={k:frame[key]['values'][k] for k in ['modelMatrix','roughness','diffuse','metalness','envMapIntensity']+(['sheenColor','sheenRoughness'] if key=='cloth' else [])},bindings=frame[key]['bindings'],program=[sha(x.encode()) for x in frame[key]['shaders']]) for key in extra},
    inputs={k:sha(base64.b64decode(frame['surface'][k]["bytes"] if k in ["pmrem","shadow"] else frame['surface'][k])) for k in ["pmrem","shadow","slfPositions","slfMoments","slfCoefficients"]},failed_wood=failed,
    native={name:sha((root/("0-"+name+".bin")).read_bytes()) for name in ["full","blackOpaqueMip0","bothOpaqueMip0","identity"]+[f"sample{n}q{i}Mip0" for n in (16,32) for i in range(4)]},
    outputs={v:{f.name:sha(f.read_bytes()) for f in sorted((run/v).glob("shader-*.bin"))} for v in ["results","sheen"]})
(run/"evidence.json").write_text(json.dumps(info,indent=2)+"\n")
if '--strict' in sys.argv and any(r[3] for r in out if r[0].startswith("sheen_")):raise SystemExit("At least one final test exceeds 1/1024.")
