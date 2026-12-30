"""Run from the root of the four capture directories: real, after, browser-before, fresh."""
from pathlib import Path
import json,sys
from PIL import Image,ImageChops
card=Path(sys.argv[1])
level=Path(sys.argv[2])
out=Image.new('RGB',(1281,772),'#273741')
for i,f in enumerate(('hold','moved','rest')):
 a,b=[Image.open(card/k/(f+'.png')).convert('RGB')for k in ('real','after')]
 assert a.size==b.size and not ImageChops.difference(a,b).getbbox()
 out.paste(b,(0,i*260))
out.paste(Image.open(level/'fresh'/'medium.png').convert('RGB'),(897,58))
out.save(card/'controls.webp',quality=90)
read=lambda p:json.loads(p.read_bytes())
m={tag:{'card':read(card/c/'probe.json'),'volume':read(level/v/'result.json')} for tag,c,v in [('before','real','browser-before'),('after','after','fresh')]}
for tag,x in m.items():
 assert not x['card']['errors'] and not x['volume']['errors']
 assert x['volume']['key']=='5%' and x['volume']['labels']==x['volume']['events']==100
 if tag=='after':
  assert not any(x['card']['reduced']) and not x['card']['sample']['writes']
  assert not x['volume']['bounds'] and not x['volume']['play']
(card/'measurements.json').write_text(json.dumps(m,indent=2)+'\n')
