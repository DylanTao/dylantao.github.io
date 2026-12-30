"""Compare fixed rounding rules for the omitted direct light. No fitted constants."""
import csv,json,sys
from pathlib import Path
import numpy as np
root=Path(sys.argv[1])
manifest=json.loads((root/'frames.json').read_text())
assert not manifest['errors']
m=manifest['data'][0]
lamp=[d for d in m['draws'] if d['lamp']]
assert len(lamp)==1
radiance=np.asarray(lamp[0]['lamp']['radiance'],dtype='f4')
def data(name,n=4):
    a=np.fromfile(root/f"0-{name}.bin",'<f4').reshape(-1,n)
    assert np.isfinite(a).all()
    return a
def half(x):
    return x.astype('f2').astype('f4')
def truncate(x):
    h=half(x)
    assert x.min()>=0
    return np.where(h>x,np.nextafter(h.astype('f2'),np.float16(-np.inf)),h)
def rows(name,values):
    with (root/(name+".csv")).open("w",newline="") as f:
        csv.writer(f,lineterminator="\n").writerows(values)
result=[['case','pixels','different','above_1_1024','max','mean']]
def check(label,a,b):
    d=abs(a-b).max(1)
    result.append([label,len(d),int((d>0).sum()),int((d>1/1024).sum()),float(d.max()),float(d.mean())])
    return d
for key,again in [('black','blackAgain'),('both','return')]:
    for l in range(10):
        check(key+str(l),data(key+'OpaqueMip'+str(l)),data(again+'OpaqueMip'+str(l)))
black=data("blackOpaqueMip0")[:,:3]
lit=data("bothOpaqueMip0")[:,:3]
src=data('energynativeopaque')
cover=src[:,3:4]
emitted=src[:,:3]
# Estimate visibility only as a validation check. No render consumes this estimate.
assert np.all(4*cover==np.rint(4*cover))
bins=np.rint((lit-black)*4/radiance)
check("coverage_channels",bins,4*cover)
check("coverage_wrong_y",bins,4*data("energyopaque")[:,3:4])
for key,delta in [('drawn',emitted),('full_energy',cover*radiance),('half_energy',cover*half(radiance))]:
    q=black+delta
    for method,target in [('pre',q),('nearest',half(q)),('truncate',truncate(q))]:
        check(key+"_"+method,lit,target)
ref=data("bothMip0")
expected=half(data("rearMip0"))
err=check("actual_upload",ref,expected)
ordinal=np.abs(ref.astype('f2').view('u2').astype('i4')-expected.astype('f2').view('u2').astype('i4'))
excess=abs(ref-expected)>1/1024
check('outside_strip',ref[cover[:,0]==0],expected[cover[:,0]==0])
count=[['samples','pixels','misses']]
for k in range(5):
    mask=cover[:,0]*4==k
    count.append([k,int(mask.sum()),int(((err>1/1024)&mask).sum())])
rows("rounding",result)
rows("coverage",count)
meta={k:m[k] for k in ['eye','focus','matrix','projCam','crop','fog','backend','textureFormat','records','objects']}
meta['peak_half_steps_at_misses']=int(ordinal[excess].max(initial=0))
meta['channels_low']=int((ref-expected>1/1024).sum())
meta['channels_high']=int((expected-ref>1/1024).sum())
meta['lamp']=lamp[0]
meta['sources']=manifest['hashes']
meta['preparation']=[d['step'] for d in m['preflight'] if d['changed']]
meta['geometry']={}
for key,draws in [('captured',m['draws']),('write',[d for d in m['draws'] if d['write']]),('opaque',[d for d in m['draws'] if d['write'] and not d['transmission']])]:
    meta['geometry'][key]=[len(draws),sum(d['instances']*d['count']//3 for d in draws)]
meta['panes']=[{'material':o['name'],'optics':o['optics'],'write':o['write']} for o in m['draws'] if 'optics' in o]
(root/'evidence.json').write_text(json.dumps(meta,separators=(',',':'))+'\n')
