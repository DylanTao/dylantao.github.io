from pathlib import Path
from PIL import Image
import json, sys
d=Path(sys.argv[1])
cases=['baseline/normal','baseline/saving','updated/normal','updated/saving','updated/offline']
data={k:json.loads((d/(k+'.json')).read_bytes()) for k in cases}
for k,row in data.items():
 assert row['visit']['n']==(4 if k.startswith('baseline') else 0)
 assert row['visit']['bytes']==(163415 if k.startswith('baseline') else 0)
 assert not row['errors']
 if k.startswith('updated') and not k.endswith('offline'):
  assert row['preview']['n']==0 and row['drop']['files']==[row['selected']]
 if k.endswith('offline'):assert row['fallback'] and row['requests']==1
out=Image.new("RGB",(1002,270),"#294353")
for i,k in enumerate([cases[0],cases[2],cases[4]]):
 im=Image.open(d/(k+'.png')).convert("RGB")
 assert im.size==(497,788)
 out.paste(im.crop((12,323,343,593)),(i*335,0))
out.save(d/'card.webp',quality=94)
(d/'requests.json').write_text(json.dumps(data,indent=2)+'\n')
