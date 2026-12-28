"""Rasterize the original six drawings to a deterministic four-bit grayscale PNG."""

import binascii
import struct
import sys
import zlib
from pathlib import Path

import pymupdf as fitz


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", binascii.crc32(tag + data))


source = Path(__file__).with_name("studies.svg")
with fitz.open(source) as doc:
    pix = doc[0].get_pixmap(colorspace=fitz.csGRAY, alpha=False)
    width, height = pix.width, pix.height
    assert (width, height) == (384, 256)
    shades = [round(x / 17) for x in pix.samples]
    data = bytearray()
    for y in range(height):
        data.append(0)
        for x in range(y * width, (y + 1) * width, 2):
            data.append(shades[x] * 16 + shades[x + 1])
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 4, 0, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(data, 9))
        + chunk(b"IEND", b"")
    )
    Path(sys.argv[1]).write_bytes(png)
    print(len(png))
