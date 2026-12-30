"""Check controlled transplants against the original two WebGL captures."""
import base64
from pathlib import Path
import csv
import os
import json
import sys
import numpy as np

root = Path(os.environ["WORK"])
out = root / sys.argv[1]
with (out/"poses.csv").open() as f:
    pairs = list(csv.DictReader(f))
rows=[]
for index,i in enumerate((0,2,7)):
    def data(fn):
        pix = np.frombuffer(fn, "<f2").reshape(-1,4).astype(float)
        assert np.isfinite(pix).all()
        return pix
    def read(which):
        return data((out/f"{i}-{which}.bin").read_bytes())
    def reference(k):
        p = root/pairs[index*2+k]["load"]/"captures"/f"{i}.json"
        return data(base64.b64decode(json.loads(p.read_text())["images"][0]))
    first,second = reference(0),reference(1)
    baseline,goal = read("none"),read("second")
    chosen = first[:,3]>0
    assert np.array_equal(first[:,3],second[:,3])
    assert np.array_equal(read("sky+atlas+projection+bias"),goal)
    assert np.array_equal(chosen,baseline[:,3]>0)
    assert np.max(abs(first-baseline))<=1/1024
    assert np.max(abs(second-goal))<=1/1024
    def score(test,src,dst):
        assert np.array_equal(src[:,3],dst[:,3])
        d = abs(src[chosen,:3]-dst[chosen,:3])
        peak = d.max(axis=1)
        rows.append([i,test,chosen.sum(),(peak>0).sum(),(peak>1/1024).sum(),f"{peak.max():.9g}",f"{d.mean():.9g}"])
        print(*rows[-1])
    score("GL_A-to-GL_B",first,second)
    score("GPU_A-to-GL_A",baseline,first)
    score("GPU_B-to-GL_B",goal,second)
    score("control-to-A",read("control"),baseline)
    score("aligned-to-A",read("aligned"),baseline)
    score("aligned-to-GL-A",read("aligned"),first)
    for name in ("normal","depth","none","sky","atlas","projection","bias","projection+bias","atlas+projection+bias","sky+atlas+projection+bias"):
        score(name+"-to-B",read(name),goal)
with (out/"rgb.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator="\n")
    w.writerow(["camera","test","covered","any","over_1_1024","peak","mae"])
    w.writerows(rows)