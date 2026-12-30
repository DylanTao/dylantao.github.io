"""Audit minting of every mip and the repeated extraction itself."""
from pathlib import Path
from collections import Counter
import sys,json,csv
import numpy as np
root=Path(sys.argv[1])
manifest=json.loads((root/"frames.json").read_text())
assert not manifest["errors"]
m=manifest["data"][0]
print([(o["material"],o["side"],o["transparent"],o["coverage"]) for o in m["objects"]])
probes=m["passChecks"]
print(Counter((v["mode"],v["unscoped"],len(v["changed"])) for v in probes))
bad=[v for v in probes if v["changed"] and not v["unscoped"]]
if bad:
    print(bad[0])
    print([(v["mode"],v["object"],v["k"],v["changed"]) for v in bad[:15]])
rows=[]
for step,v in enumerate(probes):
    rows.append([step,v["mode"],v["object"],v["k"],int(v["unscoped"]),len(v["changed"]),"/".join(map(str,v["changed"])),v.get("n",0),v.get("peak",0)])
with (root/"inputs.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator="\n")
    w.writerow("step run id field global changed levels pixels peak".split());w.writerows(rows)
def read(key):
    a=np.fromfile(root/f"0-{key}.bin",'<f4').reshape(-1,40)
    assert np.isfinite(a).all() and len(a)==m["records"]
    return a[np.argsort(a[:,0],kind='stable')]
a,b=map(read,["fields","repeatFields"])
print("deltas by field",abs(a-b).max(axis=0))
assert np.array_equal(a,b)
