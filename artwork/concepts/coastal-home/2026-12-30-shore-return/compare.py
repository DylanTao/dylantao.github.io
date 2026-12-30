"""Compare the arch in the original, intermediate and delivered Walk frames."""

import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

old, d, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)
board = Image.new("RGB", (1212, 898), "#f6f4ef")
brush = ImageDraw.Draw(board)


def font(size):
    for name in ["segoeui.ttf", "DejaVuSans.ttf"]:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


ref = {}
evidence = {}
for col, (folder, caption) in enumerate(
    [(old / "served", "Original opening"), (d / "served", "First return"), (d / "final", "Seated arch")]
):
    item = json.loads((folder / "views.json").read_text())
    assert not item["errors"] and item["light"] == "noon"
    x = 24 + col * 392
    brush.text((x, 17), caption, fill="#263339", font=font(22))
    evidence[caption] = {"sources": item["sources"]}
    for name, y, box in [("arch", 63, (414, 99, 790, 464)), ("in", 439, (418, 264, 794, 572))]:
        stats = next(r["stats"] for r in item["results"] if r["name"] == name)
        assert stats == ref.setdefault(name, stats)
        photo = Image.open(folder / (name + ".png"))
        assert photo.size == (1024, 640)
        board.paste(photo.crop(box), (x, y))
    brush.text(
        (x, 764),
        ["Sky behind the arch", "A gap at the spring", "The two stones meet"][col],
        fill="#263339",
        font=font(18),
    )
    crop = Image.open(folder / "arch.png").crop((660, 207, 754, 229))
    board.paste(crop.resize((376, 88), Image.Resampling.NEAREST), (x, 793))
evidence["views"] = ref
(out / "views.json").write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf8")
board.save(out / "arch.webp", quality=96)
