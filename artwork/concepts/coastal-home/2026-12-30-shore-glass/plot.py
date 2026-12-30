"""Display measured colour and the two off-water responses on the same camera grid."""

from pathlib import Path
import sys
import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
import json

root = Path(sys.argv[1])
frame = json.loads((root / "frames.json").read_text())["data"][0]
w, h = frame["w"], frame["h"]


def load(k):
    return np.fromfile(root / f"0-{k}.bin", "<f4").reshape(h, w, -1)


def observed(i=None):
    a, b = ("both", "noRefracted") if i is None else ("omit" + str(i), "omitDark" + str(i))
    return np.max(np.abs(load(a) - load(b)), axis=2) * (load("waveZ")[:, :, 0] == 1)


response = observed()
affected = [
    (i, o["material"])
    for i, o in enumerate(frame["objects"])
    if np.count_nonzero(observed(i)) < np.count_nonzero(response)
]
y, x = np.unravel_index(np.argmax(response), response.shape)
fig = plt.figure(figsize=(10.5, 3.6), dpi=115, facecolor="#f7f7f2")
grid = fig.add_gridspec(
    1, 4, width_ratios=[2.5, 1, 1, 1], left=0.012, right=0.989, top=0.88, bottom=0.23, wspace=0.075
)
ink = "#17303b"
ax = fig.add_subplot(grid[0])
ax.set_title("Low crossing    ·    native control", loc="left", fontsize=10.5, color=ink)
rgb = np.clip(load("full")[:, :, :3], 0, 1)
ax.imshow(
    np.where(rgb < 0.0031308, 12.92 * rgb, 1.055 * rgb ** (1 / 2.4) - 0.055),
    origin="lower",
    interpolation="nearest",
)
ax.add_patch(Rectangle((x - 10, y - 10), 21, 21, fill=False, lw=1.25, edgecolor="#fffde5"))
ax.set_axis_off()
for j, (index, label) in enumerate(
    [(None, "Both bottles")] + [(i, mat.replace("bar ", "No ")) for i, mat in affected]
):
    ax = fig.add_subplot(grid[j + 1])
    ax.set_title(label, loc="left", fontsize=10.5, color=ink)
    vals = observed(index)[y - 4 : y + 5, x - 4 : x + 5]
    ax.imshow(vals, origin="lower", interpolation="nearest", cmap="magma", vmin=0, vmax=0.0035)
    ax.set_axis_off()
    ax.text(0, -0.145, f"Peak   {vals.max():.6f}", transform=ax.transAxes, fontsize=9, color=ink)
fig.text(
    0.014,
    0.117,
    "Only the water supplied to the transmission pass changes. The directly visible water stays fixed.",
    fontsize=10,
    color=ink,
)
fig.text(
    0.014,
    0.044,
    "The three 9 × 9 grids show absolute changes in linear colour. Black is zero and yellow is 0.0035.",
    fontsize=10,
    color=ink,
)
fig.savefig(root / "bottles.png")
