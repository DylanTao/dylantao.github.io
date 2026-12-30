"""Pair the four Walk views at each ankle. Run with the views.cjs output directory."""

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

source = Path(sys.argv[1])
pairs = [
    ("West rock", "home", 642, 450),
    ("From the side", "right", 480, 402),
    ("East rock", "east", 520, 410),
    ("Above the water", "pair", 322, 480),
]
sheet = Image.new("RGB", (825, 810), "#17252b")
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype("segoeui.ttf", 19)
for column, title in enumerate(["Original", "Fitted"]):
    x = 18 + column * 400
    draw.text((x, 12), title, "#f6eee1", font=font)
    for row, (label, name, cx, cy) in enumerate(pairs):
        y = 48 + row * 189
        region = (cx - 72, cy - 33, cx + 72, cy + 27)

        def read(phase):
            return Image.open(source / f"{name}-{phase}.png").convert("RGB").crop(region)

        if column == 0:
            error = ImageChops.difference(read("fitted"), read("return"))
            print(name, "max channel error on return", max(v for _, v in error.getextrema()))
        frame = read("rest" if column == 0 else "fitted")
        sheet.paste(frame.resize((384, 160), Image.Resampling.LANCZOS), (x, y))
sheet.save(Path(__file__).with_name("contacts.webp"), lossless=True)
