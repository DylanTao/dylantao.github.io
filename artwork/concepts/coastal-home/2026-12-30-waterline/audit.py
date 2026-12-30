"""Check the added native ocean against the untouched cliff-only capture."""
from pathlib import Path
from hashlib import sha256
import json
import sys
import numpy as np


def audit(cliff, sea):
    before = json.loads((cliff/"inputs.json").read_bytes())
    after = json.loads((sea/"inputs.json").read_bytes())
    surf = json.loads((sea/"ocean.json").read_bytes())
    assert surf["pacificTime"] == 3 and surf["surfEnabled"] and not surf["fft"]
    assert surf["depthTest"] and surf["depthWrite"] and surf["side"] == 0
    assert surf["surfPoolCount"] == 2 and len(surf["surfPool"]) == 16
    assert len(before["frames"]) == len(after["frames"]) == 7
    for name, receipt in after["assets"].items():
        b = (sea/name).read_bytes()
        assert len(b) == receipt["bytes"] and sha256(b).hexdigest() == receipt["hash"]
    rows=[]
    for i, frame in enumerate(after["frames"]):
        old = before["frames"][i]
        n = frame["w"] * frame["h"]
        assert all(old[k] == frame[k] for k in ("view","proj","eye","fov","w","h","pose"))
        assert sorted(frame["order"]) == list(range(1,13))
        ids = np.fromfile(sea/f"{i}-gl-id", "u1")
        z = np.fromfile(sea/f"{i}-gl-depth", "<f4")
        rock_ids = np.fromfile(cliff/f"{i}-gl-lit", "<f4").reshape(-1,4)[:,3]
        rock_z = np.fromfile(cliff/f"{i}-gl-depth", "<f4")
        assert len(z) == len(ids) == len(rock_ids) == len(rock_z) == n
        assert np.bincount(ids, minlength=13).tolist() == frame["counts"]
        water = ids == 12
        other = ~water
        changed = (ids!=rock_ids)|(z!=rock_z)
        rows.append(dict(i=i, water=int(water.sum()), overRock=int((water & (rock_ids!=0)).sum()),
                         formerlySky=int((water & (rock_ids==0)).sum()), ties=int((water & (z==rock_z)).sum()),
                         otherChanges=int((changed & other).sum()), behind=int((water & (z>rock_z)).sum())))
    return rows


if __name__ == "__main__":
    rows=audit(Path(sys.argv[1]), Path(sys.argv[2]))
    print(json.dumps(rows,indent=2))
    assert all(row["water"] and not row["otherChanges"] and not row["behind"] for row in rows)
