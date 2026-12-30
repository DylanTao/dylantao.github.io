"""Compare paired 1280 x 720 linear-light samples. No browser or GPU required.
python sheet.py <shadow-run> <empty-pilot> <output.webp>
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

lit, empty, output = map(Path, sys.argv[1:])
w, h = 1280, 720
def image(root, name):
    return np.fromfile(root / ("0-" + name), "<f4").reshape(h, w, 4)[::-1]

gl, gpu, control = [image(lit, k) for k in ["gl-lit", "gpu-lit", "gpu-control"]]
plain = image(empty, "gl-lit")
mask = gl[:, :, 3] > 0
assert all(np.array_equal(gl[:, :, 3], a[:, :, 3]) for a in [gpu, plain, control])
def rgb(a):
    c = a[:, :, :3].clip(0,1)
    srgb = np.where(c < 0.0031308, 12.92*c, 1.055*c**(1/2.4)-0.055)
    return Image.fromarray(np.where(mask[:, :, None], (255*srgb+.5).astype(np.uint8), np.array([31,52,62],dtype=np.uint8)))

def changed(a):
    return (np.abs(gl[:,:,:3]-a[:,:,:3]).max(2) > 1/1024)
n = int(mask.sum())
removed, smooth = [int(changed(a).sum()) for a in [plain,control]]
peak = float(np.abs(gl[:,:,:3]-gpu[:,:,:3]).max())
assert removed and smooth and peak < 1/1024

canvas = Image.new("RGB", (1408,974), "#0f1d25")
draw = ImageDraw.Draw(canvas)
white, light, gold = "#f3f0e9", "#b5cbd1", "#ffa567"
def text(x,y,s,size=20,fill=white,bold=False,until=1360):
    for font in (("segoeuib.ttf" if bold else "segoeui.ttf"),("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")):
        try:
            font = ImageFont.truetype(font, size)
            break
        except OSError:
            pass
    assert x+draw.textlength(s,font=font)<until, s
    draw.text((x,y), s, anchor="lt", fill=fill, font=font)

text(48,35,"Where the sunlight stops",38,white,True)
text(48,91,f"WebGPU shaded the same eight cliff surfaces. Across {n:,} visible pixels, the largest linear RGB difference was {peak:.6f}.",21,light)
text(48,149,"WebGL    /    Original sunlight and shadows",21,white,True)
text(720,149,"WebGPU    /    Same light inputs, independent shading",21,white,True)
lefts = (48,720)
area=(454,110,814,318)
for x, source in zip(lefts,(gl,gpu)):
    panel=rgb(source).resize((640,360),Image.Resampling.LANCZOS)
    canvas.paste(panel,(x,186))
    x0,y0,x1,y1=area
    bounds=(x+x0//2,186+y0//2,x+x1//2,186+y1//2)
    draw.rectangle(bounds,outline="#081d25",width=4)
    draw.rectangle(tuple(k+d for k,d in zip(bounds,(1,1,-1,-1))),outline=gold,width=2)
text(48,581,"What the light and stone each contribute",25,white,True)
for x,label,source in ((48,"Without cast shadows",plain),(388,"Original WebGL",gl),(728,"WebGPU",gpu),(1068,"Without weathered color",control)):
    text(x,630,label,19,white,True,x+306)
    canvas.paste(rgb(source).crop(area).resize((300,174),Image.Resampling.LANCZOS),(x,665))
text(48,871, f"Across the full view, {removed:,} pixels changed without shadows and {smooth:,} changed without weathered color.",20,white)
text(48,913,"Counts use a threshold of 1/1024 per linear RGB channel. The images show the isolated surfaces in sRGB before display effects.",18,light)
canvas.save(output,lossless=True,method=5)
