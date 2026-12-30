"""Compare only exact RGBA matches with agreeing depth in the original capture."""
from pathlib import Path
import os
import csv
import json
import base64
import shutil
import numpy as np

root = Path(os.environ["WORK"])
out = root/"frozen"
run = root/os.environ["RUN"]
rows = []
for group, ids in [("approach", [0,2,7]),("crossing", [0,16])]:
    src = root/("raw-"+group)/"captures"
    dst = out/("swap-"+group)/"captures"
    dst.mkdir(parents=True)
    shutil.copyfile(src/"frames.json",dst/"frames.json")
    for i in ids:
        key = group+str(i)
        raw = json.loads((src/f"{i}.json").read_text())
        well = next(d["uniforms"] for d in raw["draws"] if "wellPatch" in d["uniforms"])
        def rgba(data):
            return np.frombuffer(data, "<f2").reshape(-1,4)
        def read(folder, j):
            return rgba((folder/f"{key}-{j}.bin").read_bytes())
        # Shader recompile for the depth diagnostic must preserve RGB.
        gpu = read(run,0)
        assert np.array_equal(gpu,read(root/"depth",0))
        reference = rgba(base64.b64decode(raw["images"][0]))
        owners = rgba(base64.b64decode(raw["images"][1]))[:,3]
        depth = np.fromfile(root/"depth"/f"{key}-1.bin", "<f4").reshape(-1,2)
        assert np.array_equal(owners,depth[:,1])
        mirror = rgba((src/f"{i}.hdr").read_bytes())
        scene_z = np.fromfile(src/f"{i}.depth","<f4")
        matches = (owners!=0)&(mirror==reference).all(axis=1)
        # One step in the 24-bit target. Keep all other pixels intact.
        mask = matches & (abs(depth[:,0]-scene_z)<=1/16777215)
        assert mask.sum()>30000
        for name, data in [("first",reference),("repeat",reference),("material",gpu),
                           ("reference",read(run,3)),("control",read(root/"depth",3))]:
            image = mirror.copy()
            image[mask] = data[mask]
            if name in ("first","repeat"):
                assert np.array_equal(mirror,image)
            image.tofile(dst/f"{i}-{name}.hdr")
        shutil.copyfile(src/f"{i}.depth",dst/f"{i}.depth")
        changed=mask&np.any(gpu!=reference,axis=1)
        counts=[int(np.sum(mask&(owners==j))) for j in [1,2,3]]
        rows.append([key,int(matches.sum()),int(mask.sum()),*counts,int(changed.sum()),
                     int(well["wellPatch"][3]),max(well["wellPatchRadiance"]),max(well["wellExit"])])
        print(*rows[-1])
with (run/"frozen.csv").open("w",newline="") as f:
    writer = csv.writer(f,lineterminator="\n")
    writer.writerow(["camera","colour_match","depth_match","foundation","mainland","ceiling","changed",
                     "sun_patch","peak_patch_radiance","peak_exit_radiance"])
    writer.writerows(rows)
