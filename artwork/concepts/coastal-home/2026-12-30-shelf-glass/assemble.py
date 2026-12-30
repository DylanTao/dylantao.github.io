"""Assemble the independent strip and the static surroundings, no shelf-on colors."""
from pathlib import Path
import numpy as np
import sys
prior,out=map(Path,sys.argv[1:3])
src=prior/sys.argv[3]/'captures'
def read(folder,name):
    x=np.fromfile(folder/(name+'.bin'),'<f4').reshape(-1,4)
    assert x.shape==(640*360,4)
    return x
dark,lit=[read(prior/'results','shader-'+k) for k in ('dark','lit')]
assert np.array_equal(dark,read(prior/'results','shader-restore'))
assert np.array_equal(lit,read(prior/'results','shader-repeat'))
direct=(dark!=lit).any(1)
assert direct.sum()==259
if '--rear' not in sys.argv:
    delta=np.zeros_like(dark)
    delta[direct]=lit[direct]-dark[direct]
    assert np.isfinite(delta).all() and np.all(delta>=0)
    delta.tofile(out/'delta.bin')
    # Only the camera-space path and material fields go to the front pass.
    payload=np.fromfile(src/'0-fields.bin','<f4').reshape(-1,40)
    payload[:,:4]=0
    payload[:,32:]=0
    payload.tofile(out/'fields.bin')
else:
    rear=read(out,'rear')
    assert np.isfinite(rear).all() and not rear[direct].any()
    # This capture has no back face at any direct shelf pixel.
    off=read(src,'0-blackMip0')
    off[direct]=dark[direct]
    flat=off.copy()
    flat[direct]=lit[direct]
    on=flat.copy()
    on[:,:3]+=rear[:,:3]
    for key,image in [('on',on),('off',off),('flat',flat)]:
        image.tofile(out/(key+'Mip0.bin'))
    print('rear effect',np.any(rear[:,:3]!=0,axis=1).sum())
