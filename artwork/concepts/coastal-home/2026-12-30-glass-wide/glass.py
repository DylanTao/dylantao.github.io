"""Compare 27-draw lamp response with two native captures. CPU only, read-only inputs."""
from pathlib import Path
from collections import Counter
import argparse, hashlib, json
import numpy as np

gate=1/1024
sha=lambda b:hashlib.sha256(b).hexdigest()

def read(file,n=4):
    a=np.fromfile(file,'<f4').reshape(-1,n)
    assert np.isfinite(a).all()
    return a

def frame(root):
    src=json.loads((root/'frames.json').read_bytes())
    assert not src['errors']
    f,=src['data']
    assert (f['w'],f['h'],f['records'])==(640,360,1718)
    checks=[c for c in f['passChecks'] if not c['unscoped']]
    assert len(checks)==104 and not any(c['changed'] for c in checks)
    return f

def signatures(root,f):
    # The two runs can assign different IDs to identical draws. Keep actual geometry,
    # depth state and every optical parameter. Check the order of optical draws too.
    out=[]
    for d in f['draws']:
        sig={k:v for k,v in d.items() if k!='id'}
        for k in ['xyz','idx']+(['normal'] if d.get('optics') else []):
            sig[k]=sha((root/f"0-{k}{d['id']}.bin").read_bytes())
        out.append(sha(json.dumps(sig,sort_keys=True).encode()))
    assert len(out)==253
    return out

def compare(x,y):
    assert x.shape==y.shape and np.isfinite(x).all() and np.isfinite(y).all()
    e=abs(x-y).max(1)
    return dict(n=len(x),changed=int((e>0).sum()),peak=float(e.max(initial=0)),failed=int((e>gate).sum()))

def bilinear(t,x,y):
    h,w=t.shape[:2]
    x,y=np.clip(x,0,w-1),np.clip(y,0,h-1)
    a,b=x.astype(int),y.astype(int)
    i,j=np.minimum(a+1,w-1),np.minimum(b+1,h-1)
    fx,fy=(x-a)[...,None],(y-b)[...,None]
    return (1-fy)*((1-fx)*t[b,a]+fx*t[b,i])+fy*((1-fx)*t[j,a]+fx*t[j,i])

def mips(image):
    # Emulate the archived reduce shader's center sampling, including odd dimensions.
    # IEEE binary16 storage. No model of GPU sampler coordinate quantization.
    t=image.reshape(360,640,-1)
    for _ in range(10):
        t=t.astype('f2').astype('f8')
        yield t
        h,w=t.shape[:2]
        x,y=max(1,w//2),max(1,h//2)
        t=bilinear(t,(np.arange(x)+.5)*w/x-.5,(np.arange(y)[:,None]+.5)*h/y-.5)

def bicubic(t,uv):
    # Exact cubic B-spline evaluated using four bilinear taps as in glass.wgsl.
    p=uv*np.array(t.shape[1::-1])+.5
    a=p-np.floor(p)
    w0,w3=(1-a)**3/6,a**3/6
    w1,w2=(3*a**3-6*a*a+4)/6,(-3*a**3+3*a*a+3*a+1)/6
    total=np.zeros((len(p),t.shape[-1]))
    taps=[(w0+w1,np.floor(p)-2+w1/(w0+w1)),(w2+w3,np.floor(p)+w3/(w2+w3))]
    for wx,x in taps:
        for wy,y in taps:
            total+=(wx[:,0]*wy[:,1])[:,None]*bilinear(t,x[:,0],y[:,1])
    return total

def optics(f,fields):
    # Only the 28 geometric/material floats reconstructed from the prior front raster.
    a=fields[:,4:32].astype('f8')
    xyz,n,v,ior=a[:,:3],a[:,4:7],a[:,8:11],a[:,11:12]
    rough=a[:,7:8]
    nn=n/np.linalg.norm(n,axis=1,keepdims=True)
    d=(nn*v).sum(1,keepdims=True)
    k=1-(1-d*d)/ior**2
    assert k.min()>=0
    ray=-v/ior+(d/ior-np.sqrt(k))*nn
    ray=ray/np.linalg.norm(ray,axis=1,keepdims=True)*a[:,12:15]*a[:,15:16]
    points=np.column_stack((xyz+ray,np.ones(len(a))))
    view=points@np.reshape(f['matrix'],(4,4))
    clip=view@np.reshape(f['projCam'],(4,4))
    uv=.5*(clip[:,:2]/clip[:,3:]+1)
    lod=np.minimum(np.log2(640)*rough*np.clip(ior*2-2,0,1),9)
    r=rough*[-1,-.0275,-.572,.022]+[1,.0425,1.04,-.04]
    d=np.clip((n*v).sum(1,keepdims=True),0,1)
    a004=np.minimum(r[:,:1]**2,np.exp2(-9.28*d))*r[:,:1]+r[:,1:2]
    fab=a004*[-1.04,1.04]+r[:,2:]
    F=a[:,24:27]*fab[:,:1]+a[:,27:28]*fab[:,1:]
    gain=a[:,20:23].copy()
    atten=a[:,19]>0
    gain[atten]*=np.exp(np.log(a[atten,16:19])/a[atten,19:20]*np.linalg.norm(ray[atten],axis=1,keepdims=True))
    def transmit(image):
        light=np.zeros((len(a),4))
        for i,t in enumerate(mips(image)):
            weight=np.maximum(1-abs(lod-i),0)
            hit=weight[:,0]>0
            light[hit]+=weight[hit]*bicubic(t,uv[hit])
        rgb=(1-F)*gain*light[:,:3]
        alpha=1-(1-light[:,3:])*gain.mean(1,keepdims=True)
        return np.hstack((rgb,alpha))
    return transmit

def experiment(root):
    wide=root/'2026-12-30-shelf-wide/capture/trial/measurement/captures'
    old=root/'2026-12-30-shelf-cross/opal/captures'
    rear_dir=root/'2026-12-30-shelf-glass/opal'
    front_dir=root/'2026-12-30-shelf-front'
    room=root/'2026-12-30-shelf-sediment/lime'
    f,prior=frame(wide),frame(old)
    for key in ['projCam','matrix','eye','fog','objects','seconds','lamps']:
        assert f[key]==prior[key]
    u,v=signatures(wide,f),signatures(old,prior)
    assert Counter(u)==Counter(v) and u[-6:]==v[-6:]
    assert all(d.get('optics') for d in f['draws'][-6:])
    front=read(front_dir/'fields.bin',40)
    assert not front[:,32:].any()
    assert sha(front.tobytes())==json.loads((front_dir/'evidence.json').read_bytes())['replay']['fields.bin']
    rear=read(rear_dir/'rear.bin')
    assert sha(rear.tobytes())==json.loads((rear_dir/'proof.json').read_bytes())['output']['rear.bin']
    gpu=lambda name:read(room/'rigged'/('shader-'+name+'.bin'))
    dark,lit=gpu('dark'),gpu('lit')
    assert np.array_equal(dark,gpu('restore')) and np.array_equal(lit,gpu('repeat'))
    table=json.loads((room/'supported/table.json').read_text())
    assert len(table)==27
    ids=gpu('identity')*4-1
    supported=np.isin(ids,[i['id'] for i in table])
    assert np.array_equal(supported.mean(1),dark[:,3]) and np.array_equal(dark[:,3],lit[:,3])
    holes=~supported.all(1)
    unknown,counts=np.unique(ids[~supported],return_counts=True)
    assert [f['draws'][int(k)]['name'] for k in unknown]==['Western gull plumage','WesternGull gloss']
    assert counts.tolist()==[15174,79]
    direct=lit-dark
    assert np.array_equal(direct,read(rear_dir/'delta.bin'))
    strip=(direct!=0).any(1)
    glass=rear[:,3]>0
    assert not np.any((holes&glass)|(strip&glass)|(strip&holes))
    assert (holes.sum(),glass.sum(),strip.sum())==(4003,1926,259)
    assert not rear[~glass].any()
    # No image from WebGL in these predictions. The rear shader stores coverage in
    # alpha even when the lamp makes no difference, so use its RGB contribution only.
    delta=direct.copy()
    delta[:,:3]+=rear[:,:3]
    transmit=optics(f,front)
    response=transmit(delta)-transmit(np.zeros_like(delta))
    direct_only=transmit(direct)-transmit(np.zeros_like(delta))
    assert np.array_equal(response,transmit(delta)-transmit(np.zeros_like(delta)))
    # Negative control: the independent 27-draw color plus the rear response lacks
    # both the gull and the static shading of the back faces.
    blank=transmit(dark)
    # Send two column masks through the same filter. All factors are nonnegative.
    # Nonzero responses show dependence on the corresponding domain.
    support=transmit(np.column_stack((holes,glass,np.zeros((len(holes),2)))))
    hits={label:int(np.count_nonzero(support[:,i])) for i,label in enumerate(('gull','rear'))}
    hashes={s:sha(x.tobytes()) for s,x in [('front',front),('rear',rear),('lit',lit),('dark',dark),('direct',direct)]}
    out=dict(signatures=sha(''.join(sorted(u)).encode()),inputs=hashes,sha_response=sha(response.astype('<f4').tobytes()),
             complete=int((~holes).sum()),rear=int(glass.sum()),lamp=int(strip.sum()),missing=int(holes.sum()),
             independent_mip0_pixels=int((~glass&~holes).sum()),mask_influence=hits)
    for mode,path in [('wide',wide),('opal',old)]:
        gl=lambda key,n=4:read(path/f'0-{key}.bin',n)
        controls={}
        for i,j in [('full','both'),('full','return'),('full','after'),('full','restored'),('dark','blackAgain'),('fullZ','darkZ')]:
            for s in ['','Z'] if i!='fullZ' else ['']:
                x,y=gl(i+s),gl(j+s)
                err=abs(x-y)
                if not np.array_equal(x,y):
                    controls[i+' vs '+j+s]=dict(channels=int((err>0).sum()),pixels=int((err.max(1)>0).sum()),peak=float(err.max()))
        for i,j in [('both','return'),('black','blackAgain')]:
            for stem in ['Mip','OpaqueMip']:
                for level in range(10):
                    assert np.array_equal(gl(i+stem+str(level)),gl(j+stem+str(level)))
        fields=gl('fields',40)
        ordered=lambda m:m[np.lexsort(m[:,:3].T)]
        assert np.array_equal(ordered(fields),ordered(gl('repeatFields',40)))
        assert np.array_equal(fields[:,:3],front[:,:3])
        assert np.array_equal(fields[:,11],front[:,11])
        on,off=fields[:,32:36],gl('without')
        for state in ['black','both']:
            assert np.array_equal(glass,np.any(gl(state+'Mip0')!=gl(state+'OpaqueMip0'),axis=1))
        assert np.array_equal(strip,np.any(gl('blackOpaqueMip0')!=gl('bothOpaqueMip0'),axis=1))
        # Explicitly hybrid absolute controls. No lit texture enters the candidate.
        base=dark.copy()
        base[glass|holes]=gl('blackMip0')[glass|holes]
        missing_rear=base.copy()
        missing_rear[glass]=dark[glass]
        missing_gull=base.copy()
        missing_gull[holes]=dark[holes]
        missing_gull_opaque=missing_gull.copy()
        missing_gull_opaque[holes,3]=1
        source=base+delta
        hybrid_on,hybrid_off=transmit(source),transmit(base)
        tests={'geometry':compare(front[:,4:32],fields[:,4:32]),'response':compare(response,on-off),
               'hybrid_map_dark':compare(base,gl('blackMip0')),'hybrid_map_lit':compare(source,gl('bothMip0')),
               'hybrid_dark_uploaded':compare(base.astype('f2').astype('f4'),gl('blackMip0')),
               'hybrid_uploaded':compare(source.astype('f2').astype('f4'),gl('bothMip0')),
               'hybrid_on':compare(hybrid_on,on),'hybrid_off':compare(hybrid_off,off),
               'hybrid_difference':compare(hybrid_on-hybrid_off,on-off)}
        neg={'native_change':compare(on,off),'no_rear':compare(direct_only,on-off),
             'no_static_rear':compare(transmit(missing_rear),off),
             'no_gull_alpha_one':compare(transmit(missing_gull_opaque),off),
             'no_gull':compare(transmit(missing_gull),off),
             'hybrid_no_rear':compare(transmit(base+direct),on),'no_static_background':compare(blank,off)}
        assert neg['native_change']['failed']>=100 and neg['no_rear']['failed'] and neg['hybrid_no_rear']['failed']
        out[mode]=dict(nonidentical=controls,tests=tests,controls=neg,
                       accepted=not controls and not any(x['failed'] for x in tests.values()))
    return out

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=Path)
    parser.add_argument('--measure',action='store_true',help='Report even failed controls')
    parser.add_argument('--check',action='store_true',help='Check the saved outcome, including failure')
    args=parser.parse_args()
    report=experiment(args.root)
    print(json.dumps(report,indent=2))
    if args.check:
        ref=json.loads(Path(__file__).with_name('comparison.json').read_bytes())
        assert ref==report
    elif not args.measure and not all(report[k]['accepted'] for k in ['wide','opal']):
        raise SystemExit('A capture failed the original gate')
