"""Compare direct linear outputs before bloom or the rest of the scene."""
from pathlib import Path
import numpy as np
import sys,json
from PIL import Image
root=sys.argv[1]
g=Path(root+'-visible-gl/up3')
d=Path(root+'-visible-check/up3')
f=json.loads((g/'inputs.json').read_bytes())['frames'][3]
view=np.array(f['view']).reshape(4,4).T
m=view[:3,:3]@f['sky']['atmoMoon'][:3]
h,w=f['h'],f['w']
q=-h/(2*m[2]*np.tan(np.deg2rad(f['fov']/2)))
x,y=round(w/2+m[0]*q),round(h/2-m[1]*q)
out=Image.new('RGB',(1452,270),'#233441')
for i,p in enumerate([g/'3-gl-sky', d/'3-gpu-light']):
 a=np.fromfile(p,'<f4').reshape(h,w,4)[::-1,:,:3]
 s=np.where(a<.0031308,12.92*a,1.055*a**(1/2.4)-.055)
 im=Image.fromarray(np.rint(np.clip(s,0,1)*255).astype('uint8'))
 out.paste(im.resize((480,270),Image.Resampling.LANCZOS),(728*i,0))
 out.paste(im.crop((x-80,y-90,x+80,y+90)).resize((240,270),Image.Resampling.LANCZOS),(728*i+484,0))
out.save(d.parent/'moon.webp',lossless=True)
