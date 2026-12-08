"""Draw the Silkscreen look's page illustrations as flat-ink SVGs, one file per hour.

    python bin/draw_silkscreen_bands.py            # writes assets/img/silkscreen/*.svg

Silkscreen (docs/look-worlds.md, section 3) is also how new drawings for the pages are made: few large
shapes anyone can name, flat inks, no outline drawn round them, the dark ink only for small sharp
things, and the picture breaking into bare paper at its ends. These are our own subjects, placed by
hand here: the La Jolla coast below the house (a sandstone bluff with the house on it, the cove, the
Scripps pier's piles, a Torrey pine on the headland) and an empty beach with a lifeguard tower. None of
the posters Sirui sent is copied, traced or imitated subject for subject.

The paper is never printed: it is the page showing through, so a drawing sits on the paper by day and
on the dark ink by night. Each hour uses the 3D home's own inks (SILK_HOURS in
assets/js/home-scene/silkscreen-world.mjs); at night the dark ink is the page itself, so what it
carried by day is printed in paper.

Every jitter comes from a fixed seed, so a re-run writes the same files.
"""

import math
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "img" / "silkscreen"
PAPER = "#f3eee3"
# light, green, accent, cool, dark: the 3D home's inks at morning, noon, afternoon and evening.
HOURS = {
    "morning": ["#efbd96", "#8fa483", "#d58468", "#6f8899", "#22303a"],
    "noon": ["#e6cc98", "#5e7b4e", "#c4663f", "#86b2c8", "#1d2b36"],
    "afternoon": ["#e4a64f", "#4f7356", "#bd5a3b", "#3f7b80", "#262229"],
    "evening": ["#f2c25a", "#3a5254", "#7d4a66", "#3c4573", PAPER],
}


def rough(points, seed, wobble=1.2, step=14):
    """A closed path through `points`, cut by hand: long sides get small kinks every `step` units."""
    rnd = random.Random(seed)
    out = []
    for i, (x0, y0) in enumerate(points):
        x1, y1 = points[(i + 1) % len(points)]
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / step))
        for k in range(n):
            t = k / n
            out.append((x0 + (x1 - x0) * t + rnd.uniform(-wobble, wobble) * (k > 0), y0 + (y1 - y0) * t + rnd.uniform(-wobble, wobble) * (k > 0)))
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in out) + "Z"


def dashes(x0, x1, y0, y1, rows, seed, length=(10, 46), gap=(8, 40), height=2.2, thin_ends=True):
    """Loose horizontal dashes, sparser toward both ends, as water and the picture's edge are printed."""
    rnd = random.Random(seed)
    d = []
    for r in range(rows):
        y = y0 + (y1 - y0) * (r + 0.5) / rows + rnd.uniform(-1, 1)
        x = x0 + rnd.uniform(0, gap[1])
        while x < x1:
            w = rnd.uniform(*length)
            mid = (x + w / 2 - x0) / (x1 - x0)
            keep = 1 - (abs(mid - 0.5) * 2) ** 3 if thin_ends else 1
            if rnd.random() < 0.35 + 0.6 * keep:
                d.append(f"M{x:.1f} {y:.1f}h{min(w, x1 - x):.1f}v{height}h-{min(w, x1 - x):.1f}Z")
            x += w + rnd.uniform(*gap)
    return "".join(d)


def band(inks):
    """The coast below the house, 1200 x 120: a low band to sit under a page's title."""
    light, green, accent, cool, dark = inks
    night = inks is HOURS["evening"]
    # By day the house is the bare paper with dark windows on a sandstone bluff; by night its walls take
    # the cool ink, its windows the lamp yellow, and the bluff the accent.
    rock, rock_shade = (accent, cool) if night else (light, accent)
    walls, lamps = (cool, light) if night else (PAPER, dark)
    sea = rough([(70, 84), (1150, 82), (1180, 120), (30, 120)], 3, 1.0, 18)
    headland = rough([(40, 88), (90, 70), (150, 62), (205, 66), (250, 78), (290, 88)], 5, 1.1)
    pine = rough([(118, 60), (128, 44), (150, 36), (172, 40), (186, 50), (176, 56), (158, 52), (142, 58)], 7, 0.9, 8)
    pine2 = rough([(150, 34), (160, 26), (178, 24), (192, 30), (184, 36), (166, 34)], 8, 0.8, 7)
    bluff = rough([(760, 84), (800, 62), (842, 50), (1010, 46), (1080, 52), (1150, 60), (1188, 74), (1196, 120), (740, 120)], 11, 1.2, 16)
    shade = rough([(800, 62), (842, 50), (872, 50), (850, 70), (826, 92), (790, 98), (762, 96)], 12, 1.0, 10)
    house = rough([(930, 22), (1030, 22), (1030, 47), (930, 47)], 13, 0.5, 30)
    deck = rough([(916, 18), (1044, 18), (1044, 22), (916, 22)], 14, 0.3, 40)
    windows = "".join(f"M{x} 29h11v12h-11Z" for x in (942, 958, 974, 990, 1006))
    sun = "M372 46a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z"
    pier = "M430 76h230v3h-230Z" + "".join(f"M{x} 79h2.4v16h-2.4Z" for x in range(436, 660, 14))
    rocks = rough([(700, 100), (716, 92), (736, 96), (744, 106), (708, 108)], 17, 0.8, 8)
    trunk = "M154 58l3 -1l2 20l-3 1Z"
    glints = dashes(300, 740, 88, 116, 5, 21)
    edge = dashes(30, 1190, 104, 120, 3, 23, length=(6, 30), gap=(6, 24), height=3)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="xMidYMax slice">'
        f'<path fill="{light}" d="{sun}"/>'
        f'<path fill="{cool}" d="{sea}"/>'
        f'<path fill="{PAPER if inks is not HOURS["evening"] else light}" d="{glints}"/>'
        f'<path fill="{green}" d="{headland}"/>'
        f'<path fill="{dark}" d="{trunk}"/>'
        f'<path fill="{green}" d="{pine}{pine2}"/>'
        f'<path fill="{rock}" d="{bluff}"/>'
        f'<path fill="{rock_shade}" d="{shade}"/>'
        f'<path fill="{walls}" d="{house}"/>'
        f'<path fill="{dark}" d="{deck}"/>'
        f'<path fill="{lamps}" d="{windows}"/>'
        f'<path fill="{dark}" d="{pier}{rocks}"/>'
        f'<path fill="{cool}" d="{edge}"/>'
        "</svg>\n"
    )


def empty(inks):
    """An empty beach at the cove, 360 x 220: for a place on a page where nothing is yet."""
    light, green, accent, cool, dark = inks
    sea = rough([(14, 112), (346, 108), (350, 150), (10, 154)], 31, 1.0, 14)
    sand = rough([(6, 150), (352, 146), (356, 214), (2, 216)], 33, 1.2, 14)
    bluff = rough([(240, 112), (262, 82), (300, 70), (340, 72), (356, 90), (356, 150), (236, 150)], 35, 1.2, 10)
    tower = rough([(92, 120), (140, 120), (136, 104), (96, 104)], 37, 0.5, 20)
    roof = rough([(86, 104), (146, 104), (116, 92)], 38, 0.4, 20)
    legs = "M98 120h3v40h-3ZM131 120h3v40h-3ZM100 142h33v2.5h-33Z" + "M140 126l26 32l-2.4 1.6l-26 -32Z"
    window = "M106 108h20v8h-20Z"
    sun = "M58 62a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z"
    tide = dashes(16, 344, 116, 148, 4, 41, length=(6, 30), gap=(8, 30))
    wash = dashes(10, 350, 156, 168, 2, 43, length=(14, 60), gap=(10, 50), height=3)
    edge = dashes(4, 356, 200, 216, 3, 45, length=(5, 24), gap=(5, 20), height=3)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">'
        f'<path fill="{light}" d="{sun}"/>'
        f'<path fill="{cool}" d="{sea}"/>'
        f'<path fill="{PAPER if inks is not HOURS["evening"] else light}" d="{tide}"/>'
        f'<path fill="{light}" d="{sand}"/>'
        f'<path fill="{cool}" d="{wash}"/>'
        f'<path fill="{green}" d="{bluff}"/>'
        f'<path fill="{accent}" d="{tower}{roof}"/>'
        f'<path fill="{dark}" d="{legs}{window}"/>'
        f'<path fill="{PAPER if inks is not HOURS["evening"] else "#181727"}" d="{edge}"/>'
        "</svg>\n"
    )


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for hour, inks in HOURS.items():
        (OUT / f"band-{hour}.svg").write_text(band(inks), encoding="utf-8", newline="\n")
        (OUT / f"empty-{hour}.svg").write_text(empty(inks), encoding="utf-8", newline="\n")
    print("wrote", sorted(p.name for p in OUT.glob("*.svg")))


if __name__ == "__main__":
    main()
