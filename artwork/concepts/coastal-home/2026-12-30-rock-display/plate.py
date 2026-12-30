"""Plot the second lit camera, preserving unmodified display bytes as the source."""
import hashlib, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

folder, output = map(Path, sys.argv[1:3])
frame = 1
report = json.loads((folder / 'score.json').read_text(encoding='utf8'))
w, h = report['width'], report['height']
row = report['frames'][frame]

def image(key):
    data = (folder / f'{frame}-{key}-rgba').read_bytes()
    assert hashlib.sha256(data).hexdigest() == row[key]['rgba']
    p = np.frombuffer(data, dtype=np.uint8).reshape(h,w,4)[::-1]
    assert set(np.unique(p[:,:,3])) == {0,255}
    return p

gl, gpu = image('gl'), image('gpu')
assert np.array_equal(gl[:,:,3], gpu[:,:,3])
err = np.abs(gl[:,:,:3].astype(np.int16)-gpu[:,:,:3]).max(axis=2)
assert (np.count_nonzero(err),err.max()) == (row['display']['changed'], row['display']['peak'])
# The two site replays keep row 0 at the bottom for comparison.
# Turn the arrays upright only here. Do not apply a second tone curve.
W,H=640,360
assert w%W==0 and h%H==0
matte = (39,59,71)
def thumbnail(p):
    rgb=np.where(p[:,:,3:]!=0,p[:,:,:3],np.uint8(matte))
    return Image.fromarray(rgb).resize((W,H),Image.Resampling.LANCZOS)
def reduce_peak(a):
    return a.reshape(H,h//H,W,w//W).max(axis=(1,3))
heat=np.empty((H,W,3),dtype=np.uint8)
heat[:]=matte
heat[reduce_peak(gl[:,:,3])>0]=[13,27,35]
heat[reduce_peak(err)==1]=[116,226,207]
heat[reduce_peak(err)>1]=[255,135,79]
canvas=Image.new('RGB',(3*W+112,H+212),'#101d25')
draw=ImageDraw.Draw(canvas)
def text(x,y,s,px=22,col='#fff9f2',bold=False):
    for family in [('segoeui.ttf','segoeuib.ttf'),('DejaVuSans.ttf','DejaVuSans-Bold.ttf')]:
        try:
            font=ImageFont.truetype(family[bold],px)
            break
        except OSError:
            font=ImageFont.load_default()
    draw.text((x,y),s,font=font,fill=col)
text(40,20,'Afternoon light on the sandstone',34,bold=True)
text(canvas.width-335,31,f'{w} × {h}    /    second pose',21,'#bfd2d6')
for x,title,panel in [(40,'WebGL',thumbnail(gl)),(56+W,'WebGPU',thumbnail(gpu)),(72+2*W,'Largest RGB difference',Image.fromarray(heat))]:
    text(x,78,title,23,bold=True)
    canvas.paste(panel,(x,118))
counts=[int((err==1).sum()),int((err>1).sum())]
text(40,H+145,f'{int((gl[:,:,3]>0).sum()):,} rock pixels     ·     Actual display colors on a blue-gray matte',22,'#bfd2d6')
text(72+2*W,H+145,f'{counts[0]:,} differ by 1 step',22,'#74e2cf',True)
text(395+2*W,H+145,f'{counts[1]:,} differ by more',22,'#ff874f',True)
canvas.save(output,lossless=True,method=4)
