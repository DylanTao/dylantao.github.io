"""Plot native, old-coordinate and matched-coordinate colour on one scale."""

import os
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

root = Path(os.environ["WORK"])
labels = ["WebGL   ·   reference", "WebGPU   ·   stale 1.00", "WebGPU   ·   fitted 1.18"]
folders = ["raw-approach/captures", "stale", "crest"]
fig, axes = plt.subplots(1, 3, figsize=(9.6, 2.35), dpi=110, facecolor="#f9f8f5")
fig.subplots_adjust(left=0.015, right=0.985, bottom=0.17, top=0.88, wspace=0.035)
for ax, title, folder in zip(axes, labels, folders):
    rgb = np.fromfile(root / folder / "0-blend.bin", "<f2").astype("f4").reshape(384, 384, 4)[106:275, 83:365, :3]
    ax.imshow(
        np.where(rgb <= 0.0031308, 12.92 * rgb, 1.055 * rgb ** (1 / 2.4) - 0.055),
        origin="lower",
        interpolation="nearest",
    )
    ax.set_axis_off()
    ax.set_title(title, loc="left", color="#21343e", fontsize=10.5)
fig.text(
    0.015,
    0.053,
    "Same geometry, light and depth map at 5.000 s. The old texture coordinates pull the water away from the near rim.",
    fontsize=9,
)
fig.savefig(root / "extent.png")
