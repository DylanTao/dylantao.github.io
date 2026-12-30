from PIL import Image
import math, glob
for old in glob.glob("old-*.png"):
 for mode in ("trim","both"):
  n=old.replace('old',mode)
  if not glob.glob(n):continue
  a=Image.open(old).convert('RGB'); b=Image.open(n).convert('RGB')
  diffs=[abs(v-w) for v,w in zip(a.tobytes(),b.tobytes())]
  print(old,mode,a.size,b.size,'MAE',round(sum(diffs)/len(diffs),3),'max',max(diffs),'Ch>2',sum(i>2 for i in diffs),'Ch>8',sum(i>8 for i in diffs))
