"""Compare the same window in each capture. Pass the prior and corrected output folders."""

import csv
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageFont, ImageDraw

base = Path(__file__).parent
plate = Image.new("RGB", (984, 424), "#16252C")
draw = ImageDraw.Draw(plate)
font = ImageFont.truetype("segoeui.ttf", 18)
rows = []
box = (1080, 399, 1350, 531)
for i, title in enumerate(["Redraw", "Hold", "Channel difference  × 16"]):
    draw.text((18 + i * 322, 9), title, "#f6eee1", font=font)

for case, root in enumerate(sys.argv[1:]):
    folder = Path(root) / "captures"
    record = json.loads((folder / "report.json").read_text())
    assert not record["errors"]
    group = record["results"][0]
    assert (group["width"], group["height"]) == (2560, 1440)
    frames = [f for f in group["rows"] if f["scenario"] == "image"]
    assert "".join(f["arm"] for f in frames) == "AABBAHALAAAABBBA"
    first = Image.open(folder / "0-A.png").convert("RGB")
    ref = np.asarray(first, dtype=np.int16)
    for index, (row, stat) in enumerate(zip(frames, group["checks"], strict=True)):
        arm = row["arm"]
        frame = Image.open(folder / f"{index}-{arm}.png").convert("RGB")
        diff = np.max(np.abs(np.asarray(frame, dtype=np.int16) - ref), axis=2)
        assert int(diff.max()) == stat["canvas"]["peak"] and len(row["shadow"]) == 4
        error = max(norm for name, norm in row["shadow"])
        above = int(np.sum(diff > 2))
        rows.append(
            dict(
                run=("prior", "served")[case],
                frame=index,
                arm=arm,
                normal_error=round(error, 7),
                peak=int(diff.max()),
                over_two=above,
                reflection_colour_words=stat["hdr"]["changed"],
                reflection_depth_words=stat["depth"]["changed"],
            )
        )
        if case == 1:
            assert error < 1e-7 and not above and not stat["depth"]["changed"]
        if index == 2:
            if case == 0:
                assert above > 0 and error > 0.5
            delta = Image.fromarray(np.minimum(255, diff * 16).astype("uint8"))
            y = 42 + case * 191
            for x, img in enumerate([first, frame, delta]):
                plate.paste(img.crop(box).resize((302, 148), Image.Resampling.NEAREST), (18 + x * 322, y))
            label = ["Previous camera", "Light camera"][case]
            draw.text((18, y + 152), f"{label}      {above} pixels over two levels", "#f6eee1", font=font)
    print(rows[-14], max(r["peak"] for r in rows[-16:]))
assert len(rows) == 32
plate.save(base / "window.webp", lossless=True)
with (base / "frames.csv").open("w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
