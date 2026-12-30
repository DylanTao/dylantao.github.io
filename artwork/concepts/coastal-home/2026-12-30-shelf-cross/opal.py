from pathlib import Path
import json,sys,subprocess,hashlib
import numpy as np
p,quad=map(Path,sys.argv[1:3])
out=p/'opal'
a=p/'trial/measurement/captures'
b=out/'captures'
f,g=[json.loads((d/'frames.json').read_text())['data'][0] for d in [a,b]]
for pat in ['0-sample16q*.bin','0-*OpaqueMip0.bin']:
    files=list(b.glob(pat))
    assert files and all((a/d.name).read_bytes()==d.read_bytes() for d in files)
def read(root,s):return np.fromfile(root/('0-'+s+'.bin'),'<f4').reshape(-1,4)
def rows(root,f):
    ids=4*read(root,'identity')-1
    lamp,=[i for i,d in enumerate(f['draws']) if d['lamp']]
    return ids==lamp
sel=rows(a,f)
assert sel.sum()==638 and np.array_equal(rows(b,g),sel)
gl=np.stack([np.stack([4*read(b,f'sampleAsh{k}q{q}Mip0') for q in range(4)],axis=1) if k!=3 else np.zeros((640*360,4,4),'<f4') for k in [1,2,3,4]],axis=2)[sel]
wg=np.fromfile(p/'diagnostics/shader-samples.bin','<f4').reshape(-1,4,5,3)[sel]
wg[:,4,0]=1
src=(quad/'extract.py').read_text()
exec(src[src.index("u=f['wood']"):].replace("f['wood']","g['surface']").replace('367','638'),globals())
subprocess.run([sys.executable,quad/'quadrature.py',out/'slots.json',out/'reference.json'],check=True)
refs=json.loads((out/'reference.json').read_text())['values']
points=json.loads((out/'slots.json').read_text())['slots']
for j,name in enumerate(['GL','WG']):
    meta=np.zeros((f['h']*f['w']*4,4),'<f4')
    for values,addrs in zip(refs,points.values()):
        meta[addrs,:3]=values[3*j:3*j+3]
        meta[addrs,3]=1
    assert meta[:,3].sum()==638
    meta.tofile(out/('angles-'+name+'.bin'))
