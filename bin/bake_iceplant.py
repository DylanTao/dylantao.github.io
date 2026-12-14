"""Bake the repeating linear leaf colour and bump lookup for the red ice plant study."""

import math
import random
from pathlib import Path

import numpy as np
from PIL import Image


def carpet(size=512):
    # Roughly 2 m square. A fleshy triangular leaf narrows towards its base. Grow pairs
    # out of short runners and wrap every brush across both edges of the tile.
    rng = random.Random(28314)
    height = np.zeros((size, size))
    tint = np.zeros_like(height)
    for _ in range(810):
        x, y = rng.random() * size, rng.random() * size
        tilt = rng.random() * math.tau
        scale = rng.uniform(0.68, 1.26)
        rise = rng.uniform(0.0, 0.37)
        red = rng.uniform(-0.17, 0.13)
        for k in range(8):
            x += size * 0.004 * math.cos(tilt - 0.9)
            y += size * 0.004 * math.sin(tilt - 0.9)
            step = k // 2
            angle = tilt + (k % 2) * math.pi + step * 1.48 + rng.uniform(-0.46, 0.46)
            length = size * scale * rng.uniform(0.030, 0.058) * (1 - step * 0.12)
            width = size * scale * rng.uniform(0.004, 0.008)
            c, s = math.cos(angle), math.sin(angle)
            cx = x + length * 0.5 * c
            cy = y + length * 0.5 * s
            dx = abs(c) * length * 0.5 + width
            dy = abs(s) * length * 0.5 + width
            j, i = np.mgrid[int(cy - dy) : int(cy + dy) + 1, int(cx - dx) : int(cx + dx) + 1]
            u = ((i - x) * c + (j - y) * s) / length
            v = np.abs((j - y) * c - (i - x) * s) / width
            inside = (u > 0) & (u < 1)
            envelope = np.clip(4 * u * (1 - u), 0, 1) ** 0.42 * (0.60 + 0.54 * u)
            ridge = np.maximum(0, envelope - v)
            h = rise + step * 0.07 + 0.46 * ridge + 0.21 * u
            rows, cols = j % size, i % size
            hit = inside & (ridge > 0) & (h > height[rows, cols])
            height[rows[hit], cols[hit]] = h[hit]
            tint[rows[hit], cols[hit]] = red + rng.uniform(-0.14, 0.14) + 0.32 * u[hit]
    # Use the ridge height as red reflectance and a shallow bump. Cooler grooves
    # separate neighbouring leaves while the tips stay copper in the distance.
    top = np.clip(height * 0.84, 0, 1)
    rgb = np.stack((0.21 + 0.79 * top, 0.24 + 0.67 * top - 0.31 * tint, 0.19 + 0.60 * top), axis=-1)
    return Image.fromarray(np.rint(255 * np.clip(rgb, 0, 1)).astype(np.uint8))


if __name__ == "__main__":
    destination = Path(__file__).resolve().parents[1] / "assets/models/home/iceplant.webp"
    carpet().save(destination, quality=78, method=6)
