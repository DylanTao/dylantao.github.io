"""Compare raw trial imagery by region. No reconstruction, interpolation or retouching before measurement."""
from pathlib import Path
from PIL import Image
import numpy as np
import sys, json

def srgb(pixels):
    a = np.maximum(pixels, 0)
    return np.rint(np.clip(np.where(a<.0031308,a*12.92,1.055*a**(1/2.4)-.055),0,1)*255).astype('u1')

def render(stem,tag,n):
    d=Path(stem+'-ocean-check')
    scene=d/f'{tag}{n}'
    prefix=json.loads((scene/'run.json').read_bytes()).get('reference','native')
    ref=Path(stem+f'-ocean-gl/{prefix}{n}')
    w,h=n*640,n*360
    page=Image.new('RGB',(1440,810),'#243943')
    board=Image.new('RGB',(1446,590),'#e4d8c9')
    for i in [1,3,5]:
        rgb=np.fromfile(scene/f'{i}-gpu-light','<f4').reshape(h,w,4)
        native=np.fromfile(ref/f'{i}-gl-lit','<f4').reshape(h,w,4)
        ocean=native[:,:,3]==12
        assert np.array_equal(ocean,rgb[:,:,3]==12)
        if i==3:
            page.paste(Image.fromarray(srgb(rgb[::-1,:,:3])).resize(page.size, Image.Resampling.LANCZOS))
        for j,buf in enumerate((native,rgb)):
            view=srgb(buf[:,:,:3])
            view[~ocean]=[36,57,67]
            crop=Image.fromarray(view[::-1]).crop((0,200*n,395*n,360*n))
            crop.thumbnail((718,192),Image.Resampling.LANCZOS)
            board.paste(crop,(j*726+(720-crop.width)//2,(i//2)*199))
    board.save(d/'paired.webp',lossless=True)
    page.save(d/'coast.webp',lossless=True)

if __name__=='__main__':
    render(sys.argv[1],sys.argv[2],int(sys.argv[3]))
