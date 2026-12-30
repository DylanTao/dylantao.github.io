"""Verify the paired comparisons at a second resolution."""

import csv
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image

rows = []
for i, root in enumerate(sys.argv[1:]):
    r = json.loads((Path(root) / "captures/report.json").read_text())
    assert not r["errors"]
    q = r["results"][0]
    assert (q["width"], q["height"]) == (3840, 2160)
    frames = [f for f in q["rows"] if f["scenario"] == "image"]
    assert "".join(row["arm"] for row in frames) == "AABBAHALAAAABBBA"
    for index, (row, stat) in enumerate(zip(frames, q["checks"], strict=True)):
        assert len(row["shadow"]) == 4
        error = max(v for name, v in row["shadow"])
        rows.append(
            dict(
                run=("prior", "served")[i],
                frame=index,
                arm=row["arm"],
                normal_error=round(error, 7),
                peak=stat["canvas"]["peak"],
                channels_changed=stat["canvas"]["changed"],
                reflection_colour_words=stat["hdr"]["changed"],
                reflection_depth_words=stat["depth"]["changed"],
            )
        )
    folder = Path(root) / "captures"
    a, b = [np.array(Image.open(folder / f).convert("RGB"), dtype=np.int16) for f in ("0-A.png", "2-B.png")]
    over_two = int((np.abs(a - b).max(axis=2) > 2).sum())
    print("First held frame, pixels over tolerance", over_two)
    print(rows[-14], max(r["peak"] for r in rows[-16:]))
assert len(rows) == 32
with Path(__file__).with_name("four-k.csv").open("w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
assert all(
    r["normal_error"] == 0
    and r["peak"] <= 2
    and not r["reflection_depth_words"]
    and not r["reflection_colour_words"]
    for r in rows[16:]
)
