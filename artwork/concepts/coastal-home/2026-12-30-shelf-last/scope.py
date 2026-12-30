"""Bound actual ray hits, local fixtures, probe cages and shadow support."""
import sys
from pathlib import Path

for target, obj, count, region in [("rail","core_facade__dark_bronze",4,7),("door","core_facade_door_lounge_1",12,7),("cloth","library-upper__linen",3,10)]:
    source = (Path(sys.argv[3])/"scope.py").read_text()
    source = source.replace("core_private_bar__honey_ash",obj).replace("==367","=="+str(count))
    source = source.replace('assert draws[wood]["view"]==draws[lamp]["view"]', '''
world = np.reshape(draws[lamp]["view"], (4,4)).T
model = np.linalg.inv(world) @ np.reshape(draws[wood]["view"], (4,4)).T
assert np.allclose(model,np.reshape(frame[target]["values"]["modelMatrix"],(4,4)).T,atol=1e-6)
''')
    source=source.replace('tri=pos[','pos=pos@model[:3,:3].T+model[:3,3]\ntri=pos[')
    source=source.replace('view=np.reshape(draws[wood]["view"],(4,4)).T', 'view=world')
    source=source.replace("assert regions==[10]","assert hits.all() and regions==[region]")
    source=source.replace('"][10])','"][region])').replace('probes=[80+', 'probes=[8*region+')
    source=source.replace('"bounds.json"','target+"-bounds.json"')
    exec(source)
    assert report['lines']==([16] if target=='cloth' else [])
    assert report['points']==([0,1,2] if target=='cloth' else [])
