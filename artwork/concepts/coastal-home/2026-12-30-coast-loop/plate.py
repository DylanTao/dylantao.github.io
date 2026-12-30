"""Plate and the retained raw observations, made after all the timed work."""
import json,sys
from pathlib import Path
from PIL import Image
d=Path(sys.argv[1])
data={p.parent.name: json.loads(p.read_bytes()) for p in sorted(d.glob('*/run.json'))}
(d/'evidence.json').write_text(json.dumps(data,indent=2)+'\n')
# Final offshore view and the three native-resolution crops, unscaled at right.
out=Image.new('RGB',(1180,486),'#233741')
out.paste(Image.open(d/'hi/frame1.png').convert('RGB').resize((864,486),Image.Resampling.LANCZOS))
for i in range(3):
 src=Image.open(d/'hi'/f'frame{i}.png').convert('RGB')
 out.paste(src.crop((720,355,1032,515)),(868,i*163))
out.save(d/'contact.webp',quality=93)
