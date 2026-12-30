"""Prepare an input-only directory for the archived 4x hardware harness."""
import sys,json
from pathlib import Path
import numpy as np

cap, candidate, out = map(Path,sys.argv[1:4])
out.mkdir(exist_ok=True)
m = json.loads((cap/"frames.json").read_text())
assert not m["errors"]
frame, = m["data"]
i, = [i for i,d in enumerate(frame["draws"]) if d['lamp']]
tags = np.fromfile(cap/'0-identity.bin','<f4').reshape(-1,4)*4
visible = tags==i+1
assert visible.sum()==638 and visible.all(1).sum()==64
data = np.load(candidate)
assert data.shape==(638,3) and np.isfinite(data).all()
samples = np.zeros((len(tags),4,4),'<f4')
samples[visible,:3]=data
samples[visible,3]=1
for q in range(4):
    # Preserve the quarter-scale input convention of the archived harness.
    (samples[:,q,:]*.25).tofile(out/f'0-sample32q{q}Mip0.bin')
pattern = np.zeros_like(tags)
pattern[:,3] = visible @ np.array([1,2,4,8])*.25
pattern.tofile(out/'0-membership.bin')
lamp=frame['draws'][i]['lamp']
assert np.array_equal(np.float32(lamp['radiance']),frame['surface']['values']['emissive'])
(out/'frames.json').write_text(json.dumps({"errors":[], "data":[{"w":640,"h":360,"draws":[{"lamp":lamp}]}]}))
print("Prepared independent unlit samples",data.shape)
