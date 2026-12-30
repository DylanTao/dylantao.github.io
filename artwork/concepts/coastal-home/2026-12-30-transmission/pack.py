"""Save the source hashes, camera and material census without the raw GL buffers."""
from pathlib import Path
import csv
import json
import shutil
import sys

shore,pilot,scope,target=map(Path,sys.argv[1:5])
target.mkdir(parents=True,exist_ok=True)
for origin,name in [(shore,"shore"),(pilot,"pilot"),(scope,"crop")]:
    shutil.copyfile(origin/"summary.csv",target/(name+".csv"))
shutil.copyfile(shore/"rays.csv",target/"rays.csv")
shutil.copyfile(scope/"crop.png",target/"crop.png")
metadata={}
for origin,name in [(shore,"shore"),(pilot,"pilot"),(scope,"crop")]:
    report=json.loads((origin/"frames.json").read_text())
    assert not report["errors"]
    metadata[name]={"sha256":report["hashes"],"frames":[]}
    for fr in report["data"]:
        keep="eye focus seconds frame w h projCam matrix objects backend textureFormat records crop passChecks".split()
        metadata[name]["frames"].append({k:fr[k] for k in keep if k in fr})
(target/"frames.json").write_text(json.dumps(metadata,separators=(",",":"))+"\n")
