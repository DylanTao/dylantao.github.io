"""Display the measured linear RGBA16F buffers with a single sRGB transfer."""
import base64
import json
import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(os.environ["WORK"])
run = root/os.environ["RUN"]
with (root/"raw-approach"/"captures"/"7.json").open(encoding="utf8") as file:
    raw = json.load(file)
swap = root/"swap-approach"/"captures"
def image(data):
    return np.frombuffer(data,"<f2").reshape(384,384,4).astype(float)[::-1]
ref = image(base64.b64decode(raw["images"][0]))
gpu = image((run/"approach7-0.bin").read_bytes())
control = image((run/"approach7-3.bin").read_bytes())
page = Image.new("RGB",(1220,872),"#131c23")
draw = ImageDraw.Draw(page)
def label(x,y,text,size=16):
    draw.text((x,y),text,font=ImageFont.truetype("segoeui.ttf",size),fill="#f3efdf")
def panel(x,y,data):
    rgb = np.maximum(0,data[:,:,:3])
    srgb = np.where(rgb>.0031308,1.055*rgb**(1/2.4)-.055,12.92*rgb)
    array = np.rint(255*np.clip(srgb,0,1)).astype("u1")
    array[data[:,:,3]==0]=[24,36,44]
    page.paste(Image.fromarray(array),(x,y))
for index,(name,key,data) in enumerate([
        ("WebGL reference","reference",ref),
        ("WebGPU sandstone","material",gpu),
        ("Unweathered albedo control","control",control)]):
    x = 20+index*398
    label(x,10,name,19)
    panel(x,44,data)
    panel(x,444,image((swap/("7-"+key+".hdr")).read_bytes()))
label(20,839,"Approach 7     /     Four isolated draws above, full mirror below     /     384 px, linear HDR to sRGB, identical exposure")
page.save(run/"foundation.png")