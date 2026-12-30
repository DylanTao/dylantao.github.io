"""Use independent complete opaque results up to the rear-layer boundary."""
from pathlib import Path
import sys,numpy as np
run,glass,front=map(Path,sys.argv[1:4])
target=run/'joined'
target.mkdir(parents=True,exist_ok=True)
def read(p):return np.fromfile(p,'<f4').reshape(-1,4)
rear=read(glass/'opal/rear.bin')
ids=read(run/'supported/shader-coverage.bin')*4
assert np.array_equal(ids,np.round(ids))
eligible=(ids!=0).all(1)&(rear[:,3]==0)
for name,mode in [('on','lit'),('off','dark'),('flat','lit')]:
    opaque=read(run/('supported/shader-'+mode+'.bin'))
    # Fallback includes the independently calculated response of the glass.
    mixed=np.where(eligible[:,None],opaque,read(glass/('opal/'+name+'Mip0.bin')))
    mixed.tofile(target/(name+'Mip0.bin'))
(target/'fields.bin').write_bytes((front/'fields.bin').read_bytes())
print(int(eligible.sum()),'pixels from the independent material pipeline')
