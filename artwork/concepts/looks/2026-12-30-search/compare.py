"""Use images from search.cjs, before and after the search changes."""

import sys
from pathlib import Path
from PIL import Image

source = Path(sys.argv[1])
dest = Path(__file__).resolve().parent
out = Image.new("RGB", (1256, 716), "#17262e")
for i, version in enumerate(("search-prior", "search-live")):
    for j, (name, box) in enumerate([("chosen", (97, 95, 717, 445)), ("offline", (330, 225, 950, 575))]):
        frame = Image.open(source / version / (name + ".png"))
        out.paste(frame.crop(box), (636 * i, 366 * j))
out.save(dest / "search.webp", quality=93, method=6)
