"""Plot the native full-mirror red, green or blue errors over the original view."""
import base64
import json
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np

root=Path(os.environ["WORK"])
page=Image.new("RGB",(1220,600),"#111a22")
draw=ImageDraw.Draw(page)
def label(x,y,text,size=17):
    draw.text((x,y),text,font=ImageFont.truetype("segoeui.ttf",size),fill="#f0ece2")
for j,name in enumerate(("Settled mirror","After a recent move","Projection-matched bias")):
    label(20+398*j,14,name,19)

def unpack(raw):
    return np.frombuffer(raw,"<f2").reshape(384,384,4)[:207,:,:3][::-1].astype(float)
for row,i in enumerate((2,7)):
    src=root/"early"/"captures"
    other=root/"validation"/"captures"
    settled=unpack((src/f"{i}.hdr").read_bytes())
    late=unpack((other/f"{i}.hdr").read_bytes())
    raw=json.loads((other/f"{i}.json").read_text())
    corrected=unpack(base64.b64decode(raw["trial"]["alignedFull"]))
    rgb=np.clip(settled,0.,1.)
    linear=np.where(rgb<=.0031308,12.92*rgb,1.055*rgb**(1/2.4)-.055)
    for j,pixels in enumerate((settled,late,corrected)):
        x,y=20+j*398,72+row*248
        data=linear.copy()
        delta=abs(pixels-settled).max(axis=2)
        count=np.count_nonzero(delta>1/1024)
        if j:
            data*=.38
            data[delta>1/1024]=[1.,.59,.23]
        image=Image.fromarray(np.rint(np.clip(data,0,1)*255).astype("u1"))
        page.paste(image,(x,y))
        label(x,y-25,(f"Frame {[62,76][row]}" if not j else f"{count:,} differing texels in crop"),15)
label(20,554,"Native lower mirror rows    /    Orange marks a linear RGB channel change above 1/1024 in the two diagnostic views.",16)
page.save(root/"error-map.png")