"""Draw the ten observations in each API and phase. Run beside water.csv."""

import csv
from decimal import Decimal, ROUND_HALF_UP, localcontext
from pathlib import Path
from statistics import median
from html import escape

folder = Path(__file__).resolve().parent
with (folder / "water.csv").open(newline="") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 10

ink, detail, red, blue = "#183238", "#415e61", "#b74d19", "#116c73"
parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title desc" viewBox="0 0 920 405">',
    '<title id="title">Time to draw reflected depth and moving waves</title>',
    '<desc id="desc">First draw took longer with WebGPU across the five cameras. The warm measurements overlap. Each endpoint represents one run order.</desc>',
    '<rect width="920" height="405" fill="#fcfaf5" rx="14"/>',
    '<g font-family="Inter, Arial, sans-serif">',
]


def label(x, y, s, weight=440, size=15, color=ink, align="start"):
    parts.append(
        f'<text x="{x}" y="{y}" text-anchor="{align}" font-size="{size}" font-weight="{weight}" fill="{color}">{escape(s)}</text>'
    )


def line(x, y, xx, yy, color, width=1):
    parts.append(
        f'<path d="M{x:.2f} {y} L{xx:.2f} {yy}" fill="none" stroke="{color}" stroke-width="{width}"/>'
    )


def marker(x, y, color, round_marker):
    if round_marker:
        parts.append(f'<circle cx="{x:.2f}" cy="{y}" r="4.6" fill="{color}"/>')
    else:
        parts.append(
            f'<rect x="{x - 4:.2f}" y="{y - 4}" width="8" height="8" fill="{color}"/>'
        )


label(27, 38, "Drawing reflection depth and waves together", 680, 23)
for x, api, color in [(678, "WebGL2", blue), (789, "WebGPU", red)]:
    marker(x, 32, color, api == "WebGL2")
    label(x + 12, 37, api, 620, 15, color)
label(
    27,
    64,
    "Five cameras at 1280 × 720 on the same RTX 3080 Ti. Each line joins two runs in opposite orders.",
    440,
    15,
    detail,
)
cameras = list(dict.fromkeys((r["route"], r["frame"]) for r in rows))
assert len(cameras) == 5
label(27, 109, "Camera", 650)
for i, (route, frame) in enumerate(cameras):
    name = "Approach" if route == "posed" else "Crossing"
    label(27, 143 + 41 * i, f"{name} {frame}")
for x, title, key, limit in [
    (161, "First draw, including setup", "first_ms", 400),
    (552, "Warm frame, median", "median_ms", 2),
]:
    label(x, 109, title + " (ms)", 650)
    scale = lambda v: x + 322 * v / limit
    for i in range(5):
        px = scale(limit * i / 4)
        line(px, 122, px, 321, "#d5dcd8")
        label(round(px, 1), 342, f"{limit * i / 4:g}", 450, 14, detail, "middle")
    for r in rows:
        y = 138 + 41 * cameras.index((r["route"], r["frame"]))
        gl = r["api"] == "gl"
        y += -6 if gl else 6
        color = blue if gl else red
        a, b = [scale(float(r[k])) for k in (key, "reverse_" + key)]
        line(a, y, b, y, color, 2)
        marker(a, y, color, gl)
        marker(b, y, color, gl)
    for j, (api, color) in enumerate([("gl", blue), ("gpu", red)]):
        sample = [
            Decimal(r[k])
            for r in rows
            if r["api"] == api
            for k in (key, "reverse_" + key)
        ]
        with localcontext() as ctx:
            ctx.rounding = ROUND_HALF_UP
            unit = Decimal("0.01" if key == "first_ms" else "0.001")
            value = median(sample).quantize(unit)
        label(
            x + j * 170,
            381,
            f"{value:.2f} ms" if key == "first_ms" else f"{value:.3f} ms",
            650,
            17,
            color,
        )
label(27, 381, "Median", 650)
parts.append("</g></svg>")
(folder / "timing.svg").write_text(
    "\n".join(parts) + "\n", encoding="utf8", newline="\n"
)
