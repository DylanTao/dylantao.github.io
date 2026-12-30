import csv, json
import numpy as np
from pathlib import Path
import sys
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

src = Path(sys.argv[1])
run = json.loads((src / "report.json").read_text())
assert not run["errors"]
records = run["results"][0]["checks"]
assert "".join(row["arm"] for row in records) == "AABBACADAEAFA"
base = np.asarray(Image.open(src / "0-A.png"), dtype=np.int16)
fig, axes = plt.subplots(2, 2, figsize=(8.4, 4.85), dpi=115, facecolor="#f7f8fa")
fig.subplots_adjust(left=0.022, right=0.978, bottom=0.085, top=0.92, wspace=0.036, hspace=0.24)
rows = []
for i, item in enumerate(records):
    arm = item["arm"]
    frame = np.asarray(Image.open(src / f"{i}-{arm}.png"), dtype=np.int16)
    diff = np.max(np.abs(frame - base), axis=-1)
    y, x = np.where(diff > 2)
    assert diff.max() == item["canvas"]["peak"]
    rows.append(
        dict(
            id=i,
            arm=arm,
            pixels_changed=int((diff > 0).sum()),
            pixels_over_2=len(x),
            peak=int(diff.max()),
            mirror_colour_words=item["hdr"]["changed"],
            mirror_depth_words=item["depth"]["changed"],
            bounds=([int(x.min()), int(y.min()), int(x.max()), int(y.max())] if len(x) else None),
        )
    )
    if i in (0, 2, 5):
        label = {0: "A    Original redraw", 2: "B    Same-camera hold", 5: "C    Draw to second colour target"}[i]
        ax = axes.ravel()[{0: 0, 2: 1, 5: 2}[i]]
        ax.imshow(frame[399:531, 1080:1350].astype("uint8"), interpolation="nearest")
        ax.set_title(label, loc="left", fontsize=10.5)
        if i == 2:
            axes[1, 1].imshow(diff[399:531, 1080:1350], cmap="magma", vmin=0, vmax=12, interpolation="nearest")
            axes[1, 1].set_title("Peak absolute channel change    B against A", loc="left", fontsize=10.5)
for ax in axes.ravel():
    ax.set_axis_off()
fig.text(
    0.022,
    0.025,
    "One 270 × 132 window from a 2560 × 1440 frame. Lower right ranges from black at 0 to yellow at 12 levels.",
    fontsize=9.25,
)
fig.savefig(src / "location.png")
with (src / "probes.csv").open("w", newline="") as f:
    out = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
    out.writeheader()
    out.writerows(rows)
print(rows[2], rows[5])
