"""Keep the previous strict gate for every slot and both full resolves."""
from pathlib import Path
import hashlib,json,sys
import numpy as np
p,last,quad=map(Path,sys.argv[1:4])
sys.argv=['score.py',str(p/'trial/measurement/captures'),str(p),'--strict']
old=(last/'score.py').read_text().replace("('results','sheen')","('results',)").replace('["results","sheen"]','["results"]').replace('if r[0].startswith("sheen_")','')
exec(old,globals())
assert all(any('vec3 cp=cross(first,d)' in s for s in frame[m]['shaders']) for m in ('wood','surface','rail','door','cloth','brass'))
assert 'let cp=cross(first,d)' in (p/'results/final.wgsl').read_text()
assert all(r[3]==0 for r in out)
for part in ['','opal']:
    sub=p/part
    for api in ['GL','WG']:
        for mode in ('dark','restore','lit','repeat'):
            path=sub/('quad'+api)/('shader-'+mode+'.bin')
            candidate=np.fromfile(path,'<f4').reshape(-1,4)
            assert np.array_equal(candidate[strip],result(mode)[strip])
            ref=off if mode in ('dark','restore') else on
            assert np.array_equal(candidate[strip],ref[strip])
def compare_points(folder):
    inputs=json.loads((folder/'slots.json').read_text())
    ref=json.loads((folder/'reference.json').read_text())
    records=[]
    for k,(encoded,slots) in enumerate(inputs['slots'].items()):
        v=np.frombuffer(bytes.fromhex(encoded),'<f4').astype(float)
        for j,api in enumerate(['GL','WG']):
            expected=np.array(ref['values'][k][3*j:3*j+3])
            measured=v[9+3*j:12+3*j]
            error=abs(expected-measured)
            rgb=error*inputs['diffuse']*v[15+j]/np.pi
            records.extend((address,j,error.max(),rgb.max()) for address in slots)
    result={}
    all_values=np.array(records)
    result['max_delta']=ref['largest_line_delta']
    assert ref['largest_line_delta']<1e-24
    result['slots']=inputs['count']
    for j,api in enumerate(['GL','WG']):
        selected=all_values[all_values[:,1]==j]
        assert len(selected)==inputs['count']
        peak=float(selected[:,3].max())
        assert peak<=gate
        result[api]=dict(peak=peak,mean=float(selected[:,3].mean()),irradiance=float(selected[:,2].max()))
    a,b=[np.array(v) for v in inputs['lights'][2][:2]]
    d=b-a
    x=np.array([np.frombuffer(bytes.fromhex(k),'<f4')[:3] for k in inputs['slots']])
    v=x-a
    t=np.clip((v@d)/(d@d),0,1)
    dist=np.linalg.norm(v-t[:,None]*d,axis=1)
    result['distance']=[float(dist.min()),float(dist.max())]
    return result
def read_alt(name):
    return np.fromfile(p/'opal/captures'/('0-'+name+'.bin'),'<f4').reshape(-1,4)
def compare_full(x,y):
    d=abs(x-y)
    return [int((d>0).sum()),float(d.max())]
alt32=np.stack([read_alt(f'sample32q{i}Mip0')[:,:3]*4 for i in range(4)],1)
assert np.array_equal(surface[strip],alt32[strip])
alt=json.loads((p/'opal/captures/frames.json').read_text())['data'][0]
assert len([c for c in alt['passChecks'] if not c['unscoped'] and not c['changed']])==104
for key in ('pmrem','shadow','slfCoefficients','slfMoments','slfPositions'):
    assert frame['surface'][key]==alt['surface'][key]
assert frame['projCam']==alt['projCam']
summary=dict(wood=compare_points(p),opal=compare_points(p/'opal'),slots_control=compare_full(surface,alt32),
     full_control=compare_full(raw('full'),read_alt('full')),slot_control_strip=compare_full(surface[strip],alt32[strip]),
     hashes={})
for name,folder in [('wood',p),('opal',p/'opal')]:
    summary['hashes'][name]={}
    for api in ['GL','WG']:
        summary['hashes'][name][api]={mode:sha(np.fromfile(folder/('quad'+api)/('shader-'+mode+'.bin'),'<f4').reshape(-1,4)[strip].tobytes()) for mode in ('dark','lit','restore','repeat')}
summary['gl']={key:sha(value[strip].tobytes()) for key,value in [('dark',off),('lit',on)]}
summary['wg']={key:sha(result(key)[strip].tobytes()) for key in ('dark','lit')}
(p/'control.json').write_text(json.dumps(summary,indent=2)+'\n')
print(summary['wood'],summary['opal'],summary['slots_control'],summary['full_control'])
