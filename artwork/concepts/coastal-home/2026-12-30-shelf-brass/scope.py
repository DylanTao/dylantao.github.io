"""Use measured material transforms to scope the brass geometry."""
import sys
from pathlib import Path
source = (Path(sys.argv[3])/"scope.py").read_text()
source = source.replace("core_private_bar__honey_ash","Cube690").replace("==367","==12")
source = source.replace('assert draws[wood]["view"]==draws[lamp]["view"]', '''
world = np.reshape(draws[lamp]["view"], (4,4)).T
model = np.linalg.inv(world) @ np.reshape(draws[wood]["view"], (4,4)).T
if "brass" in frame:
    assert np.allclose(model,np.reshape(frame["brass"]["values"]["modelMatrix"],(4,4)).T,atol=1e-6)
''')
source=source.replace('tri=pos[','pos=pos@model[:3,:3].T+model[:3,3]\ntri=pos[')
source=source.replace('view=np.reshape(draws[wood]["view"],(4,4)).T', 'view=world')
source=source.replace("assert regions==[10]",'print("probe regions",regions)')
source=source.replace('assert np.all(kernel_min>=origin) and np.all(kernel_max<origin+[crop["width"],crop["height"]])','print("shadow",kernel_min,kernel_max)')
source=source.replace('"bounds.json"','"brass-bounds.json"')
source=source.replace('report=dict(face_hits=', 'assert not regions and hits.all()\nprobes=[]\nreport=dict(face_hits=')
exec(source)
for key in [f"pointLights[{i}]" for i in range(7)]+["spotLights[0]"]:
    center=(np.linalg.inv(world) @ np.r_[u[key+".position"],1])[:3]
    print(key,"beyond cutoff",float(np.linalg.norm(point-center,axis=1).min()-u[key+".distance"]))
