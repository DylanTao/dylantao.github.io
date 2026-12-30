"""Shoulder and elbow crops. Pass original, first and selected capture folders."""

from pathlib import Path
import sys
from PIL import Image

dest = Path(__file__).resolve().parent
out = Image.new("RGB", (1572, 488), "#16202b")
for i, run in enumerate(sys.argv[1:4]):
    for j, (name, box) in enumerate([("west", (380, 109, 896, 347)), ("right", (231, 115, 747, 353))]):
        out.paste(Image.open(Path(run) / (name + ".png")).crop(box), (528 * i, 250 * j))
out.save(dest / "wings.webp", quality=94, method=6)
