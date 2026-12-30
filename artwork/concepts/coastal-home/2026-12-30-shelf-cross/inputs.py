"""Build a separate, numerical control for the wood direct term only."""
from pathlib import Path
import json,sys,subprocess
import numpy as np
p,source,quad=map(Path,sys.argv[1:4])
a=p/'trial/measurement/captures'
# Same probe extraction as the earlier paired diagnosis, both clean and
# per-pass textures are from this new native replay.
sys.argv=['audit.py',str(a),str(a),str(p)]
exec((source/'audit.py').read_text().split('terms=')[0],globals())
intro=(quad/'extract.py').read_text()
exec('import hashlib\n'+intro[intro.index("u=f['wood']"):],globals())
subprocess.run([sys.executable,quad/'quadrature.py',p/'slots.json',p/'reference.json'],check=True)
# Keep the original failed addresses in the scored controls.
(p/'wood.json').write_bytes((source/'wood.json').read_bytes())
subprocess.run([sys.executable,quad/'compare.py',p],check=True,stdout=subprocess.DEVNULL)
refs=json.loads((p/'reference.json').read_text())['values']
points=json.loads((p/'slots.json').read_text())['slots']
for j,name in enumerate(['GL','WG']):
    meta=np.zeros((f['h']*f['w']*4,4),'<f4')
    for values,addrs in zip(refs,points.values()):
        meta[addrs,:3]=values[3*j:3*j+3]
        meta[addrs,3]=1
    assert meta[:,3].sum()==367
    meta.tofile(p/('angles-'+name+'.bin'))
