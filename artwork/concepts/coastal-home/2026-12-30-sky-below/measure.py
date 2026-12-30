import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
import sys


def measure(folder, name):
    frames = [
        np.array(Image.open(folder / f"{name}-open{j or ''}.png").convert("RGB")) @ [0.2126, 0.7152, 0.0722]
        for j in range(15)
    ]
    frame = np.stack(frames)
    h, w = frame.shape[1:]
    # Middle of the sky boundary from 8 m down. Leave the white edge of the homepage out.
    a = frame[:, round(h * 0.49) : round(h * 0.79), round(w * 0.14) : round(w * 0.86)]
    high = a - gaussian_filter(a, (0, 6, 6))
    window = np.outer(np.hanning(a.shape[1]), np.hanning(a.shape[2]))
    power = np.abs(np.fft.fft2(high * window)) ** 2
    peaks = power.max(axis=(1, 2)) / power.sum(axis=(1, 2))
    delta = abs(np.diff(a, axis=0))
    acceleration = abs(np.diff(a, n=2, axis=0))
    assert len(set(i.tobytes() for i in a)) == 15
    return dict(
        mean=a.mean(),
        contrast=a.std(),
        power=peaks.mean() * 100,
        first=delta.mean(),
        p99=np.quantile(delta, 0.99),
        second=acceleration.mean(),
        rms=high.std(),
    )


for w in [390, 1440]:
    for k in ["initial", "f"]:
        print(
            w, k, *(f"{name}={value:.4f}" for name, value in measure(Path(sys.argv[1]) / f"reduced-{w}", k).items())
        )

for name, l in json.loads((Path(sys.argv[1]) / "valid-1440" / "bench.json").read_text()).items():
    for material in ["initial", "f"]:
        rows = [row for row in l if row["key"] == material and row["pair"] > 0]
        us = np.array([row["us"] for row in rows])
        assert us.size == 72 and np.min(us) > 0
        print(name, material, *np.round(np.percentile(us, [50, 95]), 2), np.round(np.median(us, axis=1), 2))

shots = Path(sys.argv[1]) / "reduced-390"
# Show the same centre crop from the two visits, omitting only the site feather.
tiles = []
for name in ["initial", "f"]:
    for key in ["sky", "open", "open7"]:
        shot = Image.open(shots / f"{name}-{key}.png").convert("RGB")
        w, h = shot.size
        tiles.append(shot.crop((34, 40, w - 34, h - 40)))
w, h = tiles[0].size
out = Image.new("RGB", (3 * w + 12, 2 * h + 6), "#f1efe8")
for n, tile in enumerate(tiles):
    out.paste(tile, ((n % 3) * (w + 6), (n // 3) * (h + 6)))
out.save(Path(sys.argv[1]) / "at-depth.webp", lossless=True)
