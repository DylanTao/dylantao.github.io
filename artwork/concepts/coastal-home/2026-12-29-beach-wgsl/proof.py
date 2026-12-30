"""Compare native half-float outputs with one fixed transfer function."""

import os
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

root = Path(os.environ["LAB"])
fig = plt.figure(figsize=(12, 5.5), dpi=140, facecolor="#f7f6f3")
grid = fig.add_gridspec(
    2, 3, left=0.027, right=0.973, bottom=0.155, top=0.789, hspace=0.35, wspace=0.042
)
ink = "#1f323e"
soft = "#405967"
heat = LinearSegmentedColormap.from_list(
    "heat", ["#12222e", "#287381", "#77d0b4", "#ffdb85"]
)
fig.text(0.027, 0.906, "The wet edge of the beach", color=ink, weight="bold", size=19)
fig.text(
    0.027,
    0.853,
    "One mirror crop, upright and magnified. The right column measures the largest absolute change on any linear RGB channel.",
    color=soft,
    size=10,
)
for row, (prefix, light) in enumerate(
    [("winter", "December · 4:15 pm"), ("solar", "April · 12:53 pm")]
):

    def frame(name, prefix=prefix):
        path = root / prefix / "swap-crossing" / "captures" / f"0-{name}.hdr"
        return np.fromfile(path, "<f2").reshape(384, 384, 4)[::-1, :, :3].astype(float)

    first = frame("first")
    assert np.array_equal(first, frame("dry"))
    fixed = frame("reordered")

    def display(a):
        a = a.clip(0, 1)
        return np.where(a <= 0.0031308, 12.92 * a, 1.055 * a ** (1 / 2.4) - 0.055)

    delta = abs(first - fixed).max(2)
    for col, (name, a) in enumerate(
        [
            ("Before", display(first)),
            ("Swash applied last", display(fixed)),
            ("Change", delta),
        ]
    ):
        ax = fig.add_subplot(grid[row, col])
        ax.imshow(
            a[207:269, 244:384][::-1],
            cmap=heat,
            vmin=0,
            vmax=0.26,
            aspect="equal",
            interpolation="nearest",
        )
        ax.set_axis_off()
        ax.set_title(
            name if col else f"{light}    /    {name}",
            fontsize=10,
            loc="left",
            color=ink,
            pad=7,
            weight="bold",
        )
fig.text(
    0.027,
    0.076,
    "Disabling swash in the original shader left every pixel unchanged. Moving it after the sand restored the darker band.",
    size=10,
    color=ink,
)
fig.text(
    0.027,
    0.033,
    "Crossing 0 · 140 × 62 texels · fixed sRGB display · change scale from 0 (navy) to 0.26 (yellow)",
    size=9,
    color=soft,
)
fig.savefig(root / "tables" / "shore.png")
