"""Assemble optical fields from the new raster and the original material bindings."""
from pathlib import Path
import numpy as np
import json,sys
p,out,prior=map(Path,sys.argv[1:4])
frame=json.loads((p/'frames.json').read_text())['data'][0]
lens={d['name']:d for d in frame['draws'] if d['transmission']>0}
raw=np.array(json.loads((out/'raster.json').read_text()),dtype='<f4')
f=np.zeros((len(raw),40),dtype='<f4')
f[:,:3]=raw[:,:3]
f[:,4:7]=raw[:,3:6]
f[:,7]=2
f[:,8:12]=raw[:,6:]
eye=np.asarray(frame['eye'],dtype='<f4')
view=eye-f[:,4:7]
f[:,12:15]=view/np.linalg.norm(view,axis=1)[:,None]
for k in np.unique(raw[:,0]).astype(int):
    entry=lens[frame['objects'][k]['material']]
    m=entry['optics']
    assert not any(m['maps']) and np.array_equal(np.array(m['world']).reshape(4,4),np.eye(4))
    t=raw[:,0]==k
    f[t,15]=m['ior']
    f[t,16:20]=[1,1,1,m['thickness']]
    f[t,20:24]=m['attenuationColor']+[m['attenuationDistance']]
    metal=m['metalness']
    f[t,24:27]=(1-metal)*np.array(m['color'])
    f[t,27]=entry['transmission']
    f0=((m['ior']-1)/(m['ior']+1))**2
    f[t,28:31]=np.minimum(f0*np.array(m['specularColor']),1)*m['specularIntensity']*(1-metal)+metal*np.array(m['color'])
    f[t,31]=m['specularIntensity']*(1-metal)+metal
assert np.isfinite(f).all()
f.tofile(out/'fields.bin')
for k in ('on','off','flat'):
    name=k+'Mip0.bin'
    (out/name).write_bytes((prior/name).read_bytes())
