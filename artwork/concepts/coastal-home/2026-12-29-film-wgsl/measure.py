"""Compare unmodified 16-bit float targets and plot measured linear values."""

import csv
import json
import os
import sys
from pathlib import Path

import numpy as np

root = Path(os.environ["WORK"])
capture = root / "raw-approach/captures"
replay = root / sys.argv[1]
records = []
meta = json.loads((capture / "0.json").read_text())
device = json.loads((replay / "device.json").read_text())
assert device["repeat"] and device["times"] == meta["times"] == [5, 5.175, 5.35, 5.7]
assert meta["w"] == meta["h"] == 384
assert (capture / "repeat.bin").read_bytes() == (capture / "0-raw.bin").read_bytes()
assert (capture / "restored.bin").read_bytes() == (capture / "0-blend.bin").read_bytes()


def load(folder, name):
    values = np.fromfile(folder / (name + ".bin"), "<f2").reshape(384, 384, 4)
    assert np.isfinite(values).all()
    return values.astype("f4")


def peak(a, b):
    return np.abs(a - b).max(axis=-1)


def record(name, values):
    records.append(
        [t, name, values.size, np.count_nonzero(values), np.count_nonzero(values > 1 / 1024), float(values.max())]
    )


base = load(capture, "base")
channels = ("raw", "normal", "radiance", "blend", "dark")
for i, t in enumerate(meta["times"]):
    gl = {k: load(capture, f"{i}-{k}") for k in channels}
    gpu = {k: load(replay, f"{i}-{k}") for k in channels}
    native = load(capture, f"{i}-albedo")[..., 3] == 6
    if not i:
        mask = native
        visible = peak(gl["blend"], base) > 0
        first = gl
    record("coverage", (native != mask) | ((gpu["normal"][..., 3] > 0) != native))
    # Count any change from the no-water scene. Some film fragments have zero alpha.
    gl_changed = peak(gl["blend"], base) > 0
    gpu_changed = peak(gpu["blend"], base) > 0
    record("exposure", (gl_changed != visible) | (gpu_changed != gl_changed) | (gl_changed & ~mask))
    for k in channels:
        diff = peak(gl[k], gpu[k])
        assert not diff[~mask].any()
        record(k, diff[visible if k == "blend" else mask])
    # Independently test that the opaque underlay + GL film explains the visible result.
    alpha = gl["raw"][..., 3:]
    predict = (1 - alpha) * base[..., :3] + alpha * gl["raw"][..., :3]
    record("source_over", peak(predict, gl["blend"][..., :3])[visible])
    record("gl_no_env", peak(gl["raw"], gl["dark"])[mask])
    record("wg_no_env", peak(gpu["blend"], load(replay, f"{i}-unlit"))[visible])
    record("motion_rgb", peak(first["blend"], gl["blend"])[visible])
    record("motion_env", peak(first["radiance"], gl["radiance"])[visible])

with (replay / "samples.csv").open("w", newline="") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(["clock", "test", "samples", "changed", "over_1_1024", "peak"])
    writer.writerows(records)

if "--plot" in sys.argv:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, axes = plt.subplots(2, 2, figsize=(8.4, 4.95), dpi=115, facecolor="#f9f8f5")
    fig.subplots_adjust(left=0.025, right=0.975, bottom=0.09, top=0.94, wspace=0.025, hspace=0.20)
    fields = [
        ("Native WebGL  ·  5.000 s", first["blend"][..., :3]),
        ("WebGPU film + native bed  ·  5.000 s", load(replay, "0-blend")[..., :3]),
        ("Colour change  ·  5.000 to 5.700 s", peak(first["blend"], gl["blend"])),
        ("Reflected light change  ·  same interval", peak(first["radiance"], gl["radiance"]) * visible),
    ]
    for ax, (name, values) in zip(axes.ravel(), fields):
        ax.set_title(name, loc="left", fontsize=10.5, color="#21343e", pad=5)
        if values.ndim == 3:
            values = np.where(values <= 0.0031308, 12.92 * values, 1.055 * values ** (1 / 2.4) - 0.055)
        ax.imshow(
            values[93:281, 0:384], origin="lower", interpolation="nearest", cmap="magma", vmin=0, vmax=0.022
        )
        ax.set_axis_off()
    fig.text(
        0.025,
        0.03,
        "Top   Linear RGB encoded as sRGB.     Below   Peak absolute channel change on visible water, black 0 to yellow 0.022+.",
        fontsize=9,
    )
    fig.savefig(replay / "film.png")
