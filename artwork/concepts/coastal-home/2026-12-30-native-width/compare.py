"""Compare current WebGL geometry in two independent visits plus same-scene controls."""
from pathlib import Path
import sys, json
import numpy as np
from PIL import Image,ImageOps
d=Path(sys.argv[1])
records={key:[json.loads((d/key/f'frame{i}.json').read_bytes()) for i in range(4)] for key in ('before','fresh','alternating')}
def sizes(row):return {k:v['bytes'] for k,v in row['stats'].items()}
diff=[]
for i,(a,b,c) in enumerate(zip(*records.values())):
 assert a['device']==b['device']==c['device']
 assert a['w']==b['w']==c['w']==1280 and a['h']==b['h']==c['h']==720
 assert c['hash']==b['hash'] and c['switched']==554 and c['drawSeries'][0]==b['calls']
 assert b['stats']==c['stats']
 assert all(b['stats'][k]['count']==v['count'] for k,v in a['stats'].items())
 assert sum(sizes(a).values())-sum(sizes(b).values())==3570528
 assert sum(a['calls'].values())==sum(b['calls'].values()) and a['calls']['u16']<b['calls']['u16']
 assert c['hashes']==[c['hash']]*3 and not c['difference']['changed'] and not c['repeat']['changed']
 assert c['drawSeries'][1]['u16']<c['drawSeries'][0]['u16']
 if i<3:assert len(set(sum(row.values())for row in c['drawSeries']))==1
 src=[Image.open(d/k/f'view{i}.png').convert("RGB") for k in ('before','fresh')]
 x=np.abs(np.asarray(src[0],dtype='i')-np.asarray(src[1],dtype='i')).max(axis=2)
 diff.append(dict(different=int((x>0).sum()),peak=int(x.max()),aboveOne=int((x>1).sum()),lowest=int(np.where(x>1)[0].max(initial=-1))))
 if not i:
  src[1].save(d/'coast.webp',quality=92)
for k in records:assert records[k][2]['hash']==records[k][3]['hash']
(d/'proof.json').write_text(json.dumps(dict(visits=records,screenDifferences=diff),indent=2)+'\n')
print(sizes(a),sizes(b),diff)
