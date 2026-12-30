"""Plot only quantities from the readbacks. No screen captures or subjective adjustment."""

from pathlib import Path
import os, sys
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

src = Path(os.environ["OUT"]) / "captures"
out = Path(os.environ["WORK"]) / sys.argv[1]
fig, axes = plt.subplots(2, 3, figsize=(12, 5.42), dpi=113, facecolor="#f6f7f8")
fig.subplots_adjust(left=0.014, right=0.99, top=0.922, bottom=0.109, wspace=0.028, hspace=0.075)
for i in (0, 1):

    def gl(k):
        return np.fromfile(src / f"{i}-{k}.bin", "<f4").reshape(360, 640, 4)[:, :, :3]

    def gpu(k):
        return np.memmap(out / f"{i}-{k}.bin", dtype="<f4", mode="r", shape=(360, 640, 4, 4))[:, :, 3, :3]

    def srgb(rgb):
        a = np.clip(rgb, 0, 1)
        return np.where(a <= 0.0031308, 12.92 * a, 1.055 * a ** (1 / 2.4) - 0.055)

    axes[i, 0].imshow(srgb(gl("full")), origin="lower", interpolation="nearest")
    axes[i, 1].imshow(srgb(gpu("full")), origin="lower", interpolation="nearest")
    effect = np.max(np.abs(gpu("first") - gpu("noFacade")), axis=2)
    axes[i, 2].imshow(effect, origin="lower", interpolation="nearest", cmap="magma", vmin=0, vmax=0.009)
for ax, name in zip(
    axes[0],
    [
        "WebGL    ·    full control",
        "WebGPU    ·    reflection over shore",
        "Change from withholding façade colour",
    ],
):
    ax.set_title(name, loc="left", fontsize=10.5, color="#142c3b")
for ax in axes.ravel():
    ax.set_axis_off()
fig.text(
    0.014,
    0.060,
    "Top    Low crossing at 3.00 s.      Below    Nearshore at 3.35 s.      Linear images shown in sRGB before the site's finish.",
    fontsize=10,
    color="#142c3b",
)
fig.text(
    0.014,
    0.021,
    "Right    Largest channel change from black (0) to yellow (0.009+), with the same mirror depth.",
    fontsize=10,
    color="#142c3b",
)
fig.savefig(out / "joined.png")
