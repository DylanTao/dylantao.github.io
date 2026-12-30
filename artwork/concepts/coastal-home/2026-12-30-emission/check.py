from pathlib import Path
import numpy as np,sys,json
p=Path(sys.argv[1]);f=json.loads((p/'frames.json').read_text())["data"][0]
a=lambda name,c=4:np.fromfile(p/f"0-{name}.bin","f4").reshape(-1,c)
d=abs(a('fields',40)[:,32:36]-a('without')).max(1)
print('GL responses',len(d),(d>1/1024).sum(),d.max())
print('mips changed',[(abs(a('bothMip'+str(i))-a('blackMip'+str(i))).max(1)>0).sum() for i in range(10)])
print('draw count',len(f['draws']), 'fog',f['fog'])
print('lamp',[(i,o) for i,o in enumerate(f['draws']) if o['lamp']])
print('geometry',sum(o['count']*o['instances']//3 for o in f['draws']))
print('flagged',[o['name'] for o in f['draws'] if any(o['flags']) or o['cut'] or o['shader']][:40])
