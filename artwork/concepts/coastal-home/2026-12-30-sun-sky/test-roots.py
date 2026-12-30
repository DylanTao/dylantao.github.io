"""Predict the two arithmetic paths from the ray directions alone."""
import json, math, struct, sys

def f(x):
    return struct.unpack('<f',struct.pack('<f',x))[0]

def root(d, fuse):
    # Python doubles retain the exact 48-bit product of two fp32 values.
    # The additions below are also exact in the exponent range of these samples.
    h = f(f(.001)*f(7.35))
    r = f(6360+h)
    c = f(h*f(12720+h))
    b = f(r*d)
    disc = f(b*b-c) if fuse else f(f(b*b)-c)
    sq = f(math.sqrt(max(disc,0)))
    return f(1000*f((-r*d if fuse else -b)-sq))

with open(sys.argv[1],encoding="utf-8-sig") as data:
    result=json.load(data)
assert all(s['changed']==0 for name in ['ground','canopy'] for s in result[name]['stats'])
assert result['ray']['stats'][2]['changed']==0
for sample in result['ray']['sample']:
    gl=sample['gl']; gpu=sample['gpu']; d=gl[2]
    assert d==gpu[2]
    assert root(d,True)==gl[0] and root(d,False)==gpu[0]
    print(sample["x"],sample["y"],gl[0],gpu[0])
