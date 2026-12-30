"""Compare independently chosen coverage with unrounded, stored and resolved native samples."""
import sys,csv,json,hashlib
from pathlib import Path
import numpy as np
old,run,glass=map(Path,sys.argv[1:4])
p=old/'trial/measurement/captures'
q=old/'opal/captures'
read=lambda name:np.fromfile(p/('0-'+name+'.bin'),'<f4').reshape(-1,4)
alt=lambda name:np.fromfile(q/('0-'+name+'.bin'),'<f4').reshape(-1,4)
gate=1/1024
rows=[]
def test(name,candidate,reference,required=True):
    assert candidate.shape==reference.shape
    d=abs(reference-candidate).max(-1)
    assert np.isfinite(d).all()
    rows.append([name,d.size,int((d>0).sum()),int((d>gate).sum()),float(d.max()),float(d.mean()),int(required)])
    print(*rows[-1])
    if required:assert d.max()<=gate
    return d
def truncate(x):
    t=x.astype('f2')
    return np.where(t>x,np.nextafter(t,np.float16(-np.inf)),t).astype('f4')
owner=read('identity')*4-1
native_owner=4*np.stack([read(f'sampleIds{i}Mip0')[:,0] for i in range(4)],axis=1)-1
samples=lambda n:4*np.stack([read(f'sample{n}q{i}Mip0')[:,:3] for i in range(4)],axis=1)
raw,stored=samples(32),samples(16)
assert np.array_equal(truncate(raw),stored)
for mode in ['prior','base','vertex','expanded','supported']:
    d=old/'results' if mode=='prior' else run/mode
    table=json.loads(((run/'base' if mode=='prior' else d)/'table.json').read_text())
    ids=np.array([-1]+[m['id'] for m in table])
    available=np.isin(owner,ids[1:])
    if mode=='supported':
        gpu=np.fromfile(d/'shader-coverage.bin','<f4').reshape(-1,4)*4
        assert np.array_equal(gpu,np.round(gpu)) and np.array_equal(gpu,np.fromfile(d/'shader-again.bin','<f4').reshape(-1,4)*4)
        emitted=ids[gpu.astype(int)]
        test('owner_previous_GPU',emitted,np.where(available,owner,-1))
        truth=np.where(np.isin(native_owner,ids[1:]),native_owner,-1)
        changed=np.argwhere(emitted!=truth)
        test('owner_native',emitted,truth,False)
        misses=[dict(pixel=int(j),sample=int(k),gpu=int(owner[j,k]),native=int(native_owner[j,k])) for j,k in changed]
        print(misses)
        assert not np.any((emitted>=0)&(emitted!=truth))
        assert np.array_equal(emitted,np.where(available,owner,-1))
        available=emitted>=0
    full=available.all(1)
    pred=np.fromfile(d/'shader-samples.bin','<f4').reshape(-1,4,3)
    required=mode in ('vertex','supported')
    test(mode+'_samples',pred[available],raw[available],required)
    for key,repeat,native in [('dark','restore','black'),('lit','repeat','both')]:
        candidate=np.fromfile(d/('shader-'+key+'.bin'),'<f4').reshape(-1,4)
        assert np.array_equal(candidate,np.fromfile(d/('shader-'+repeat+'.bin'),'<f4').reshape(-1,4))
        if required:assert np.array_equal(candidate[:,3],available.mean(1))
        test(mode+'_'+key,candidate[full],read(native+'OpaqueMip0')[full],required)
test('stored',truncate(pred[available]),stored[available])
for m in table:
    mask=emitted==m['id']
    test('material_'+m['group'],pred[mask],raw[mask])
for key in ('bothMip0','blackMip0','blackOpaqueMip0','bothOpaqueMip0'):
    assert np.array_equal(read(key),alt(key))
def joined(name,n=4):
    return np.fromfile(run/'joined'/(name+'.bin'),'<f4').reshape(-1,n)
rear=np.fromfile(glass/'opal/rear.bin','<f4').reshape(-1,4)
eligible=full&(rear[:,3]==0)
for key,state in [('off','black'),('on','both')]:
    native=alt(state+'Mip0')
    assert np.array_equal(native[eligible],alt(state+'OpaqueMip0')[eligible])
    test('composite_'+key,joined(key+'Mip0'),native)
    test('uploaded_'+key,joined(key+'Mip0').astype('f2').astype('f4'),native)
fields=np.fromfile(q/'0-fields.bin','<f4').reshape(-1,40)
assert np.array_equal(fields[:,:3],joined('fields',40)[:,:3])
on,off=fields[:,32:36],alt('without')
a,b,c=[joined('rebuilt'+k,12)[:,:4] for k in ('on','off','flat')]
assert np.sum(test('native_change',on,off,False)>gate)>=100
assert np.sum(test('no_rear',c,on,False)>gate)>0
test('glass_on',a,on)
test('glass_off',b,off)
test('glass_response',a-b,on-off)
with (run/'scores.csv').open('w',newline='') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(('test','count','different','over_1_1024','peak','mean','required'))
    w.writerows(rows)
sha=lambda file:hashlib.sha256(file.read_bytes()).hexdigest()
report=dict(missing=misses,all_samples=owner.size,all_pixels=len(owner),supported=int(available.sum()),complete=int(full.sum()),partial=int(available.any(1).sum()-full.sum()),eligible=int(eligible.sum()),
    source={key:sha(p/('0-'+key+'.bin')) for key in ['identity','blackOpaqueMip0','bothOpaqueMip0']},
    outputs={name:{file.name:sha(file) for file in sorted((run/name).glob('*.bin'))} for name in ('supported','joined')})
(run/'coverage.json').write_text(json.dumps(report,indent=2)+'\n')


if misses and '--strict' in sys.argv:raise SystemExit('Native ownership differences retained')
