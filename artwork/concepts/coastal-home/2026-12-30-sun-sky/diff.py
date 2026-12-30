"""Produce a visual atlas comparison and per-face statistics from the strict raw checks."""
from pathlib import Path
from hashlib import sha256
import sys, json

import numpy as np
from PIL import Image

def read(path, digest):
    b=path.read_bytes()
    assert sha256(b).hexdigest()==digest
    return np.frombuffer(b,dtype='<f2').reshape(1024,768,4)[:512,:,:3].astype(np.float32)

def display(rgb):
    y=np.where(rgb>.0031308,1.055*np.maximum(0,rgb)**(1/2.4)-.055,12.92*rgb)
    return np.rint(255*y.clip(0,1)).astype('uint8')

def report():
    shade,first,current,output=map(Path,sys.argv[1:])
    summary=json.loads((current/'atlas.json').read_text())
    before=json.loads((first/'atlas.json').read_text())
    assert summary['reference']==before['reference'] and summary['limit']==before['limit']==1/1024
    gl=read(shade/'0-map-4.bin',summary['reference'])
    gpu=read(current/'atlas',summary['atlas'])
    initial=read(first/'atlas',before['atlas'])
    def errors(array):
        e=np.max(np.abs(gl-array),axis=2)
        heat=np.stack([e*1024,e*100,e*13],axis=2).clip(0,1)
        blocks=e.reshape(2,256,3,256).transpose(0,2,1,3).reshape(6,256,256)
        print('Over 1/1024 per face (+X +Y +Z -X -Y -Z)',(blocks>1/1024).sum(axis=(1,2)).tolist())
        return np.rint(255*heat).astype('uint8')
    # Flip individual faces from their storage convention for inspection.
    strip=np.vstack([np.hstack([display(gl),display(gpu)]),np.hstack([errors(initial),errors(gpu)])])
    plate=strip.reshape(4,256,1536,3)[:,::-1].reshape(strip.shape)
    Image.fromarray(plate).save(output,quality=98,method=6) # visual aid only

if __name__=='__main__':
    report()
