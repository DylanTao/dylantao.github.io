"""Paired native and independent lighting. All untested pixels use the same matte."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image


def image(raw, mask, crop):
    # Display-only transfer. The error check works on original linear values.
    linear = np.where(mask[:, :, None], raw[:, :, :3], 0.)
    rgb = np.where(linear <= .0031308, 12.92 * linear,
                   1.055 * np.maximum(linear, 0) ** (1 / 2.4) - .055)
    px = np.rint(np.clip(rgb, 0, 1) * 255).astype('u1')
    px[~mask] = [36, 57, 67]
    return Image.fromarray(px[::-1]).crop(crop)


def plate(stem, tag, name=None):
    control = name is not None
    n = 2 if control else 3
    root = Path(stem + '-beach-check')
    native = Path(stem + f'-beach-gl/native{n}')
    trial = root / (tag + str(n))
    left = (root / (name + str(n))) if control else native
    # Frame the shallows on the left for the control, the broad beach for the full material.
    w, h = (524, 150) if control else (762, 330)
    board = Image.new('RGB', (3*w+12 if control else 2*w+6, 2*h+6), '#ddd2c1')
    shape = (360*n, 640*n)
    views = [(1, 0, 525), (4, 0, 570)] if control else [(3, 330, 710), (4, 310, 750)]
    for y, (i, left_edge, top) in enumerate(views):
        crop = left_edge, top, left_edge+w, top+h
        owner = np.fromfile(native / f'{i}-gl-id', 'u1').reshape(shape)
        sand = (owner == 13) | (owner == 14)
        reference = None
        for x, (base, key) in enumerate([(left, 'gpu-light' if control else 'gl-lit'), (trial, 'gpu-light')]):
            raw = np.fromfile(base / f'{i}-{key}', '<f4').reshape(*shape, 4)
            assert np.array_equal(raw[:, :, 3][sand], owner[sand])
            board.paste(image(raw, sand, crop), (x*(w+6), y*(h+6)))
            if control and not x:
                reference = raw
        if control:
            # Show the absolute side-by-side change, independent of the native reference.
            delta = np.max(np.abs(raw[:, :, :3]-reference[:, :, :3]), axis=2)
            assert not np.any(delta[~sand])
            heat = np.full((*shape, 3), [36, 57, 67], dtype='u1')
            heat[sand] = [66, 90, 96]
            heat[delta > 1/1024] = [153, 223, 208]
            heat[delta > .1] = [255, 166, 89]
            board.paste(Image.fromarray(heat[::-1]).crop(crop), (2*(w+6), y*(h+6)))
    board.save(root / ('swash.webp' if control else 'sand.webp'), lossless=True)


if __name__ == '__main__':
    plate(*sys.argv[1:])
