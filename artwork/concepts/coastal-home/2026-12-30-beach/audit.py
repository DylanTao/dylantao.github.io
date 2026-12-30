"""Run with python -B audit.py [path/to/...-shore-fill]. No browser or device."""
from pathlib import Path
import csv
import json
import os
import sys
os.environ['OPENBLAS_NUM_THREADS'] = '1'
import numpy as np

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "2026-12-30-shore-fill"
out = csv.writer(sys.stdout, lineterminator='\n')
out.writerow(['width','pose','water','partial_quad','in_swash_est','blend_est','swash_full_est','depth_below_38cm_est'])
for n in (2,3):
    src = root / f"native{n}"
    ocean = json.loads((src / 'ocean.json').read_text())
    record = json.loads((src / 'inputs.json').read_text())
    w,h = record['w'], record['h']
    assert not ocean['fft'] and ocean['surfEnabled'] and ocean['pacificTime'] == 3 and ocean['oceanWaveCount'] == 10
    lanes,cells = ocean['surfSize']
    start,end,lo,hi = ocean['surfBounds']
    profile = np.fromfile(src / "ocean-line", '<f2').astype(float)
    atlas = np.fromfile(src / "ocean-atlas", '<f2').astype(float).reshape(lanes,cells,4)
    assert np.isfinite(profile).all() and np.isfinite(atlas).all()
    for k,frame in enumerate(record['frames'][1:],1):
        ids = np.fromfile(src / f"{k}-gl-id", 'u1').reshape(h,w)
        depth = np.fromfile(src / f"{k}-gl-depth", '<f4').reshape(h,w)
        assert frame['order'] == [1,2,3,4,5,12,6,7,8,9,10,11,13,14]
        assert np.bincount(ids.ravel()).tolist() == frame['counts']
        if k == 1:
            origin = ids,depth
        if k == 6:
            assert np.array_equal(origin[0],ids) and np.array_equal(origin[1],depth)
            continue
        water = ids==12
        partial = int(water.sum() - 4*water.reshape(h//2,2,w//2,2).all((1,3)).sum())
        # Approximate the interpolated world position from recorded GL depth, lower-left origin.
        y,x = np.nonzero(water)
        clip = np.array([(x+.5)*2/w-1, (y+.5)*2/h-1, depth[water].astype(float)*2-1, np.ones(len(x))])
        matrix = lambda key: np.array(frame[key]).reshape(4,4).T
        point = np.linalg.inv(matrix('proj') @ matrix('view')) @ clip
        X,Z = point[[0,2]]/point[3]
        lane = np.clip((X-start)/(end-start)*(lanes-1),0,lanes-1)
        d = Z-np.interp(lane,np.arange(lanes),profile)
        row = np.clip((d-lo)/(hi-lo)*(cells-1),0,cells-1)
        u,v = np.minimum(lane.astype(int),lanes-2),np.minimum(row.astype(int),cells-2)
        a,b = lane-u,row-v
        def interp(t):
            return (1-b)*atlas[t,v,1]+b*atlas[t,v+1,1]
        surf_g = (1-a)*interp(u)+a*interp(u+1)
        def smooth(q):
            t=np.clip(q,0,1)
            return t*t*(3-2*t)
        weight = smooth((d-lo)/2.2)*smooth(np.minimum(X-start,end-X)/3.4)*(d<=hi)
        out.writerow([w,k,len(x),partial,(weight>.001).sum(),((weight>.001)&(weight<=.995)).sum(),
                      (weight>.995).sum(),((weight>.001)&(surf_g<.38)).sum()])
