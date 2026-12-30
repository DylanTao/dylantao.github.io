"""Plot the measured albedo, normals and two failed derivative quads without a scene render."""
from pathlib import Path
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

old, new, out = map(Path, sys.argv[1:4])
f = json.loads((old / "score.json").read_bytes())["frames"][1]
h, w = f["h"], f["w"]
def field(root, name):
    return np.fromfile(root / ("1-" + name), "<f4").reshape(h, w, 4)[::-1]
gl, before, after = (field(root, name) for root, name in ((old,"gl-albedo"), (old,"gpu-albedo"), (new,"gpu-albedo")))
ngl, n0, n1 = (field(root, name) for root, name in ((old,"gl-surface"), (old,"gpu-surface"), (new,"gpu-surface")))
ngl2 = field(new, "gl-surface")
assert np.array_equal(gl, field(new, "gl-albedo"))
assert all(np.array_equal(a[:,:,3], gl[:,:,3]) for a in (before, after))
errors = [abs(ref[:,:,:3] - a[:,:,:3]).max(2) for ref, a in ((ngl, n0), (ngl2, n1))]
assert [int((a>1/1024).sum()) for a in errors] == [8,0]
def srgb(a):
    a = a[:,:,:3].clip(0,1)
    return np.where(a < .0031308, a*12.92, 1.055*a**(1/2.4)-.055)
def rgb(a):
    return Image.fromarray(np.clip(a*255+.5, 0, 255).astype(np.uint8))
def full(a):
    return rgb(np.where(gl[:,:,3:] > 0, a, [.086,.149,.188])).resize((640,360),Image.Resampling.LANCZOS)

canvas = Image.new("RGB", (1408,920), "#0f1d25")
draw = ImageDraw.Draw(canvas)
white, light, gold = "#f3f0e9", "#b5cbd1", "#ffa567"
def text(x,y,s,size=20,fill=white,bold=False):
    for font in (("segoeuib.ttf" if bold else "segoeui.ttf"),("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")):
        try:
            font = ImageFont.truetype(font, size)
            break
        except OSError:
            pass
    draw.text((x,y), s, anchor="lt", fill=fill, font=font)
text(48,35,"Where the cliff turns 45°",38,white,True)
text(48,91,"At the second camera pose, eight pixels sampled the sandstone texture along the wrong axis.",21,light)
text(48,149,"WebGL    /    Sandstone color before lighting",21,white,True)
text(720,149,"WebGPU    /    Surface normals after the fix",21,white,True)
x0,y0=1055,h-1-493
for left,panel in ((48,full(srgb(gl))), (720,full(n1[:,:,:3]*.5+.5))):
    canvas.paste(panel,(left,186))
    x, y=left+x0//2,186+y0//2
    draw.rectangle((x-3,y-3,x+13,y+9),outline="#071b24",width=3)
    draw.rectangle((x-2,y-2,x+12,y+8),outline=gold,width=2)
    draw.line((x+12,y-2,x+29,y-22,x+56,y-22),fill="#091923",width=4)
    draw.line((x+12,y-2,x+29,y-22,x+56,y-22),fill=gold,width=2)
text(48,586,"The same 20 × 12 pixels",25,white,True)
text(366,590,"The cross product determines which two coordinates the rock texture uses.",19,light)
r=np.s_[y0:y0+12,x0:x0+20]
assert np.array_equal(ngl[r], ngl2[r])
def detail(a):
    return rgb(srgb(a[r])).resize((300,180),Image.Resampling.NEAREST)
def eplot(e):
    return rgb(np.where(e[r][:,:,None]>1/1024, [1,.6,.35], [.095,.18,.215])).resize((300,180), Image.Resampling.NEAREST)
for left,title,panel in ((48,"WebGL reference",detail(gl)),(388,"First WebGPU pass",detail(before)),(728,"Fused multiply-add",detail(after)),(1068,"Eight original errors",eplot(errors[0]))):
    text(left,644,title,19,white,True)
    canvas.paste(panel,(left,677))
text(48,880,"Orange marks a normal component off by more than 1/1024. All 921,600 pixels in this pose now pass.",19,light)
canvas.save(out, lossless=True, method=6)
