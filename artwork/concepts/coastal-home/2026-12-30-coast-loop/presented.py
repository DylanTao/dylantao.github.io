from pathlib import Path
import numpy as np
from PIL import Image
import json,sys
root=Path(sys.argv[1])
stone=Path(sys.argv[2])
results=[]
for n,folder in ((2,'small'),(3,'hi')):
 prev=None
 for pose in range(3):
  shot=Image.open(root/folder/f'frame{pose}.png').convert('RGB')
  w,h=shot.size
  assert (w,h)==(640*n,360*n)
  pixel=np.asarray(shot)
  src=np.fromfile(stone/f'run{n}b'/f'{pose}-gpu-rgba',dtype=np.uint8).reshape(h,w,4)[::-1]
  assert set(np.unique(src[:,:,3]))=={0,255}
  target=np.where(src[:,:,3:]==255,src[:,:,:3],np.array([36,57,67],dtype='u1'))
  diff=np.max(abs(pixel.astype(np.int16)-target),axis=2)
  changed=None if prev is None else int(np.any(prev!=pixel,axis=2).sum())
  prev=pixel
  row=dict(width=w,pose=pose,cliff=int((src[:,:,3]>0).sum()),wrong=int((diff>0).sum()),max=int(diff.max()),changed=changed)
  print(row)
  results.append(row)
assert all(x['wrong']==0 and (x['pose']==0 or x['changed']>x['cliff']//2) for x in results)
(root/'presented.json').write_text(json.dumps(results,indent=2)+'\n')
