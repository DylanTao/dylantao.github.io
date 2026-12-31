"""CPU diagnostic linking the earlier vertex comparison to the actual pose-2 misses."""
from pathlib import Path
import numpy as np
import json,sys
stem=Path(sys.argv[1])
source=Path(str(stem)+"-ocean-gl/native2")
trial=Path(str(stem)+"-ocean-check/uvfused2")
stage=Path(sys.argv[2])
V=np.fromfile(source/'ocean-vertices','f4').reshape(-1,3)
tri=np.fromfile(source/'ocean-indices','u2').reshape(-1,3)
p=np.fromfile(stage/'gl-main','f4').reshape(-1,5,4)
q=np.fromfile(stage/'wg-local','f4').reshape(2,-1,4)[0]
wave=np.fromfile(stage/'wg-wave','f4').reshape(2,-1,4)[0]
cam=json.loads((source/'inputs.json').read_bytes())
assert (cam["w"],cam["h"])==(1280,720)
# Reconstruct sampled R16F shoreline at each vertex from the actual table. The
# interpolation grid has 256 bins per texel on this adapter. Verify both sides.
u=cam['frames'][0]['water']['uniforms']
a,b,lo,hi=np.asarray(u['surfBounds'],'f4')
line=np.fromfile(source/'ocean-line','f2')
x,z=V[:,0],V[:,2]+u['oceanWindOrigin'][1]
lane=np.clip(np.rint((x-a)/(b-a)*(len(line)-1)*256)/256,0,len(line)-1)
s=z-np.interp(lane,np.arange(len(line)),line).astype('f2').astype('f4')
f=np.float32
span=f(2.2)
mask=(s>lo)&(s<lo+span)&(x>a+3.4)&(x<b-3.4)
x1=(s-lo)*(f(1)/span)
x2=(s-lo)*(f(1)/((lo+span)-lo))
smoothA=x1*x1*(3-2*x1)
smoothB=x2*(x2*(3-2*x2))
def diff(a,b):return int(np.count_nonzero(a[mask]!=b[mask]))
print('In the slope band away from lateral attenuation:',mask.sum())
print('Unmatched GL weights:',diff(smoothA,p[:,0,3]),'unmatched WebGPU weights:',diff(smoothB,wave[:,3]),'GL vs WebGPU:',diff(smoothA,smoothB))
def resolve(y):
 f=cam['frames'][y]
 expected=np.fromfile(source/f'{y}-gl-normal','f4').reshape(-1,4)
 got=np.fromfile(trial/f'{y}-gpu-light','f4').reshape(-1,4)
 mismatches=np.flatnonzero((got[:,3]==12)&(np.max(abs(got[:,:3]-expected[:,:3]),axis=1)>1/1024))
 if not len(mismatches): return
 coords=np.stack([mismatches%1280,mismatches//1280],axis=1)+.5
 clip=p[:,2]@np.asarray(f['water']['modelView']).reshape(4,4)@np.asarray(f['proj']).reshape(4,4)
 raster=(clip[:,:2]/clip[:,3:]+1)*[640,360]
 v=tri[np.all(clip[tri,3]>0,axis=1)]
 area=raster[v]
 def included(point):
  rel=area-point
  nextv=np.roll(rel,-1,axis=1)
  c=rel[:,:,0]*nextv[:,:,1]-rel[:,:,1]*nextv[:,:,0]
  return v[np.all(c>=0,axis=1)|np.all(c<=0,axis=1)]
 hits=[included(pt) for pt in coords]
 ids,n=np.unique(np.concatenate(hits).ravel(),return_counts=True)
 print('pose',y,'misses',len(mismatches),'distinct enclosing triangles',len(np.unique(np.concatenate(hits),axis=0)))
 for k,count in zip(ids,n):
  if np.any(p[k,2]!=q[k]):
   print('vertex',k,'samples',count,'local GL minus WGSL',p[k,2]-q[k],'weight delta',p[k,0,3]-wave[k,3])
for i in range(1,6): resolve(i)
