"""Display the close cameras, with a mask from the winning surface IDs."""
from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

base,target=map(Path,sys.argv[1:3])
image=Image.new("RGB",(1520,740),"#11222c")
def font(s):
    for name in ("segoeui.ttf","DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name,s)
        except OSError:
            pass
    return ImageFont.load_default()
draw=ImageDraw.Draw(image)
def label(x,y,txt,size=20):
    draw.text((x,y),txt,font=font(size),fill="#ecf1ed")
for i,title in enumerate(("WebGL","WebGPU","Limestone edge")):
    label(28+494*i,16,title,23)
for y,folder in enumerate(("detail","ridge")):
    d=base/folder
    frame=json.loads((d/"inputs.json").read_bytes())["frames"][0]
    obj,=(x for x in frame["draws"] if x["material"]=="chalk limestone.001")
    def read(backend):
        return np.fromfile(d/f"0-{backend}-lit",dtype=np.float32).reshape(720,1280,4)[::-1]
    a,b=read("gl"),read("gpu")
    assert np.array_equal(a[:,:,3],b[:,:,3])
    visible=a[:,:,3]==obj["id"]
    count=int(visible.sum())
    assert count==json.loads((d/"score.json").read_bytes())["reports"][0]["objects"][str(obj["id"])]["n"]
    def display(c):
        linear=np.clip(c[:,:,:3],0.,1.)
        return np.uint8(255*np.where(linear<=.0031308,12.92*linear,1.055*linear**(1/2.4)-.055)+.5)
    mask=np.uint8(display(a)*.23)
    # Mark within two input pixels so the thin edge survives the reduced plate.
    halo=np.asarray(Image.fromarray(np.uint8(visible)*255).filter(ImageFilter.MaxFilter(5)))>0
    mask[halo]=[110,244,198]
    for x,p in enumerate([display(a),display(b),mask]):
        image.paste(Image.fromarray(p).resize((480,270),Image.Resampling.LANCZOS),(28+494*x,62+332*y))
    label(28,343+332*y,["First angle","From the exposed side"][y])
    label(1016,343+332*y,f"{count:,} pixels at source size")
image.save(target,lossless=True,method=5)
