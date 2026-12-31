"""Isolate the two rotated-noise seams in 1280x720 probe2, using the GPU study's lattice.py.
Usage: python -B boundary.py path/to/ocean-gpu path/to/ocean-gl/taps2
The fold is a numerical hypothesis, not a claim about compiled opcodes.
"""
import json
import sys
from math import floor
from pathlib import Path
from types import FunctionType
import numpy as np

trial, taps = map(Path, sys.argv[1:])
sys.path.insert(0, str(trial))
import lattice

def check(u, coords, gl, wgsl):
    ref, second = lattice.wave(u, coords)
    x, z = coords[:2]
    f = np.float32
    a, b = f(.6), f(.8)
    rot = np.array([b*x - a*z, a*x + b*z])
    raw = rot*f(1/.648)
    post = raw+f(41)
    folded = np.floor(post).astype(float)+(raw-np.floor(raw)).astype(float)
    independent = (raw.astype(float) + 41)
    # Keep the wind, footprint, carrier phases, first field and variance identical.
    # Substitute a single alternate second-field input into the continuous reference.
    def test(pt):
        def noise(x, y):
            if (x,y) == second:
                return lattice.noise(*map(float,pt))
            return lattice.noise(x,y)
        fn = lattice.wave
        alt = FunctionType(fn.__code__,dict(fn.__globals__, noise=noise))
        value = alt(u,coords)[0]
        return {'shift':7.8*lattice.noise(*map(float,pt)),
                'maxAbsGL':float(max(abs(value-gl))),
                'maxAbsWGSL':float(max(abs(value-wgsl)))}
    return {'oceanXZ':coords[:2].tolist(), 'rotatedGrid':second,
            'preOffsetF32':raw.tolist(), 'postOffsetF32':post.tolist(),
            'continuous':test(second), 'f32Coherent':test(post),
            'offsetInHashOnly':test(independent), 'foldFractionBeforeOffset':test(folded),
            'onlyYPlusOne':test([second[0],second[1]+1]),
            'onlyYMinusOne':test([second[0],second[1]-1]),
            'acrossSeamShiftDelta':7.8*abs(lattice.noise(second[0],round(second[1])+1e-5)-
                                               lattice.noise(second[0],round(second[1])-1e-5))}

frames = json.loads((taps/'inputs.json').read_bytes())['frames']
rows = []
for i in range(1,7):
    base = trial/'probe2'
    def data(folder, key, channels=4):
        return np.fromfile(folder/f'{i}-{key}','<f4').reshape(-1,channels)
    mask = np.fromfile(base/f'{i}-gpu-id','u1')==12
    assert mask.size==1280*720
    assert np.array_equal(mask,np.fromfile(taps/f'{i}-gl-id','u1')==12)
    wgsl = data(base,'gpu-taps',20).reshape(-1,5,4)
    gl = data(taps,'gl-ripple')[mask,:3]
    coords = data(taps,'gl-coord')[mask]
    err = np.max(abs(gl-wgsl[:,4,:3]),axis=1)
    assert np.isfinite(err).all()
    indices = np.flatnonzero(err>1/1024)
    assert np.array_equal(coords[indices,:3],wgsl[indices,1,:3])
    pixels = []
    for n,idx in zip(indices,np.flatnonzero(mask)[indices]):
        pixel = check(frames[i]['water']['uniforms'],coords[n],gl[n],wgsl[n,4,:3])
        pixels.append(dict(x=int(idx%1280), y=int(idx//1280), **pixel))
    rows.append(dict(pose=i, water=len(err), peakRipple=float(err.max()), pixels=pixels))
print(json.dumps(rows,indent=2))
