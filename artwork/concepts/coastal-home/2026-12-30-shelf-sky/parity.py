"""Compare the prior and new raw capture. Swap order is irrelevant only if material identity survives."""
from collections import Counter
from pathlib import Path
import hashlib
import sys
import json

import numpy as np

old, new = map(Path,sys.argv[1:3])
def key(p,draw):
    i = draw["id"]
    return (json.dumps({k:v for k,v in draw.items() if k!="id"},sort_keys=True),
            *[hashlib.sha256((p/f"0-{name}{i}.bin").read_bytes()).hexdigest() for name in ["xyz","idx"]])
def frame(p):
    return json.loads((p/"frames.json").read_text())["data"][0]
a,b = map(frame,[old,new])
assert all(a[k]==b[k] for k in ("projCam","eye","passChecks"))
assert all(a["surface"][k]==b["surface"][k] for k in ("values","attrs","shaders"))
ka,kb = [[key(p,d) for d in f["draws"]] for p,f in [(old,a),(new,b)]]
assert Counter(ka) == Counter(kb)
print("draws",len(ka),"reordered",sum(x!=y for x,y in zip(ka,kb)))
def read(p):
    return (4*np.fromfile(p/"0-identity.bin","<f4")).astype(int)
x,y = map(read,[old,new])
lookup = np.array([0]+[ka.index(k)+1 for k in kb])
print("ID changes",np.count_nonzero(x!=y),"after reorder",np.count_nonzero(x!=lookup[y]))
assert np.array_equal(x, lookup[y])
for glob in ("0-sample32q*.bin", "0-*OpaqueMip0.bin", "0-lineDirect*.bin", "0-full.bin"):
    files = list(new.glob(glob))
    assert files
    for f in files:
        assert (old/f.name).read_bytes()==f.read_bytes(),f
    print(glob,len(files))
