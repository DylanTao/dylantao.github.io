"""Render only recorded measurements. Timing rows omit warmup and captures."""

import csv
from pathlib import Path
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
with (folder / "timing.csv").open(newline="") as f:
    rows = [r for r in csv.DictReader(f) if r["scenario"] == "sample"]

ink = "#162c39"
sky = "#316a91"
rust = "#b84926"
fig, ax = plt.subplots(2, 1, figsize=(9, 4.3), dpi=120)
fig.subplots_adjust(left=0.068, right=0.978, top=0.89, bottom=0.13, hspace=0.56)
for panel in ax:
    panel.spines[:].set_visible(False)
    panel.tick_params(length=0, colors=ink, labelsize=9)
    panel.grid(axis="y", color="#e8edef")
    panel.set_axisbelow(True)
fixed = [r for r in rows if r["order"] != "live"]
for tag, label, col in [("A", "Redraw", rust), ("B", "Hold", sky)]:
    xs = [i + 1 for i, r in enumerate(fixed) if r["arm"] == tag]
    ax[0].scatter(xs, [float(fixed[i - 1]["ms"]) for i in xs], s=19, c=col, label=label)
ax[0].legend(ncols=2, loc="upper right", frameon=False, bbox_to_anchor=(1, 1.27), fontsize=9)
ax[0].set_title("Synchronized draw time, ms     ·     ABBA then BAAB", loc="left", color=ink, fontsize=11)
ax[0].axvline(48.5, color=ink, alpha=0.34, lw=0.7, ls="--")
ax[0].set_xticks([1, 24, 48, 72, 96])
ax[0].set_xlim(0, 97)
live = [r for r in rows if r["order"] == "live"]
ys = [float(r["interval"]) for r in live]
ax[1].set_title("Moving scene, interval between draws in ms", loc="left", color=ink, fontsize=11)
ax[1].plot(range(1, len(ys) + 1), ys, color="#8ba2af", lw=1.1)
ax[1].axhline(90, color=ink, alpha=0.6, lw=0.8, ls="--", label="90 ms limit")
xs = [i + 1 for i, r in enumerate(live) if r["result"] == "reused"]
ax[1].scatter(xs, [ys[i - 1] for i in xs], s=27, c=sky, zorder=4, label="Actual reuse")
ax[1].legend(ncols=2, loc="upper right", frameon=False, bbox_to_anchor=(1, 1.27), fontsize=9)
ax[1].set_xticks([1, 16, 32, 48, 64])
ax[1].set_xlim(0, 65)
ax[1].set_xlabel("Measured frame", color=ink, fontsize=9)
fig.savefig(folder / "time.png")
