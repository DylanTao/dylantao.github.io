"""Display unscaled lower mirror rows of the carved-rock reference and control."""
import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

root=Path(os.environ["WORK"])
page=Image.new("RGB",(1220,618),"#111b21")
draw=ImageDraw.Draw(page)
def text(x,y,label,size=16):
    draw.text((x,y),label,font=ImageFont.truetype("segoeui.ttf",size),fill="#edf1e1")
for col,(name,phase) in enumerate([
    ("WebGL reference","reference"),("WebGPU sandstone","material"),("Unweathered cut and ceiling","control")]):
    x=20+398*col
    text(x,11,name,19)
    for row,(folder,when) in enumerate([(root,"December afternoon"),(root/"solar","April solar noon")]):
        y=74+row*260
        if col==0:
            text(20,y-25,when)
        path=folder/"swap-crossing"/"captures"/("16-"+phase+".hdr")
        rgb=np.fromfile(path,"<f2").reshape(384,384,4)[:218,:,:3][::-1].astype(float)
        c=np.maximum(0,rgb)
        transfer=np.where(c>.0031308,1.055*c**(1/2.4)-.055,12.92*c)
        page.paste(Image.fromarray(np.rint(255*np.clip(transfer,0,1)).astype("u1")),(x,y))
text(20,574,"Crossing 16     /     Before water distortion     /     Native 384 × 218 crop, identical sRGB transfer")
page.save(root/"archive"/"sandstone.png")