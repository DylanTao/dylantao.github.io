"""Measure the coast's light through twilight from rendered pixels.

Two fixed views (bin/lab_scene.cjs), every listed minute of one day:
  sea   the house from the sea, looking east at the cliff (the architecture review's view)
  west  from the beach below the terrace, looking west at the sea and the sky

Patches (1600 x 900 frames) are read as mean CIELAB (D65, from sRGB) lightness L* and chroma C*ab,
with the hue angle, and kept beside the sun's true elevation the scene reports.

  python bin/twilight_meter.py capture <outDir> <label> --date=2026-12-07 --minutes=930,935,... \
      [--base=http://127.0.0.1:4271/al-folio/] [--live] [--query=weather=clear] [--quality=high]
  python bin/twilight_meter.py measure <outDir> <label>          (writes <label>.csv)
  python bin/twilight_meter.py plot <out.png> <csv> [<csv> ...]   (curves against the sun's elevation)

`capture` runs lab_scene.cjs once per call; with --live, SITE_ROOT (or this checkout) serves the scene
modules over the built site, so a before (no --live) and an after (--live) come from one served build.
"""

import csv
import json
import math
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEA = {"target": [0, 4, 10], "yaw": 3.1416, "pitch": 0.12, "radius": 58, "fov": 38}
WEST = {"target": [0, 12, -40], "yaw": 0, "pitch": -0.35, "radius": 36, "fov": 60}
# (view, name, x0, y0, x1, y1) in 1600 x 900 pixels.
PATCHES = [
    ("sea", "cliff_lit", 150, 500, 250, 600),
    ("sea", "cliff_shade", 1310, 690, 1370, 770),
    ("sea", "window", 840, 495, 880, 540),
    ("sea", "terrace", 740, 562, 900, 574),
    ("sea", "sky_east", 40, 30, 240, 90),
    ("west", "sky_10", 760, 580, 840, 620),
    ("west", "sky_45", 760, 60, 840, 100),
    ("west", "sea", 1300, 830, 1500, 880),
]


def parse(argv):
    opts, rest = {}, []
    for a in argv:
        if a.startswith("--"):
            k, _, v = a[2:].partition("=")
            opts[k] = v if _ else True
        else:
            rest.append(a)
    return rest, opts


def capture(out, label, opts):
    os.makedirs(out, exist_ok=True)
    minutes = [int(m) for m in str(opts["minutes"]).split(",")]
    date = opts.get("date", "2026-12-07")
    actions = [{"fullscreen": True}, {"wait": 2500}]
    for m in minutes:
        actions += [
            {"minute": m},
            {"camera": SEA},
            {"wait": int(opts.get("settle", 1500))},
            {"shot": f"sea-{m:04d}"},
            {"log": "(() => { const a = document.querySelector('[data-home-desk-scene]').getSceneEvidence().ecology.atmosphere;"
                    f" return {{ minute: {m}, elevation: a.sun.trueElevation, gain: a.gain, moon: a.moon }}; }})()"},
            {"camera": WEST},
            {"wait": 900},
            {"shot": f"west-{m:04d}"},
        ]
    path = os.path.join(out, f"{label}-actions.json")
    with open(path, "w") as f:
        json.dump(actions, f)
    cmd = [
        "node",
        os.path.join(ROOT, "bin", "lab_scene.cjs"),
        os.path.join(out, label),
        f"--base={opts.get('base', 'http://127.0.0.1:4271/al-folio/')}",
        "--visitor",
        f"--clock={date}T12:00:00-08:00",
        "--w=1600",
        "--h=900",
        f"--quality={opts.get('quality', 'high')}",
        f"--actions=@{path}",
    ]
    if opts.get("query"):
        cmd.append(f"--query={opts['query']}")
    if opts.get("live"):
        cmd.append("--live")
    env = dict(os.environ)
    env.setdefault("SITE_ROOT", ROOT)
    result = subprocess.run(cmd, env=env, capture_output=True, text=True)
    log = []
    for line in result.stdout.splitlines():
        if line.startswith("LOG "):
            log.append(json.loads(json.loads(line[4:])) if line[4:].startswith('"') else json.loads(line[4:]))
        elif not line.startswith("SHOT"):
            print(line)
    with open(os.path.join(out, f"{label}-sun.json"), "w") as f:
        json.dump(log, f, indent=1)
    print(f"captured {len(minutes)} minutes into {out} ({label})")


# sRGB -> CIELAB (D65)
def _lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def lab(rgb):
    r, g, b = (_lin(v) for v in rgb)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 216 / 24389 else (24389 / 27 * t + 16) / 116
    fx, fy, fz = f(x), f(y), f(z)
    return 116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)


def measure(out, label):
    from PIL import Image
    import numpy as np

    with open(os.path.join(out, f"{label}-sun.json")) as f:
        suns = {s["minute"]: s for s in json.load(f)}
    rows = []
    for m in sorted(suns):
        row = {"minute": m, "elevation": suns[m]["elevation"], "gain": suns[m]["gain"]}
        for view, name, x0, y0, x1, y1 in PATCHES:
            path = os.path.join(out, f"{label}-{view}-{m:04d}.png")
            if not os.path.exists(path):
                continue
            px = np.asarray(Image.open(path).convert("RGB").crop((x0, y0, x1, y1)), dtype=np.float64).reshape(-1, 3)
            # The mean in linear light, back to sRGB, then CIELAB: the patch's average colour as light.
            lin = np.where(px / 255 <= 0.04045, px / 255 / 12.92, ((px / 255 + 0.055) / 1.055) ** 2.4).mean(axis=0)
            srgb = [255 * (12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055) for v in lin]
            L, a, b = lab(srgb)
            row[f"{name}_L"] = round(L, 2)
            row[f"{name}_C"] = round(math.hypot(a, b), 2)
            row[f"{name}_h"] = round(math.degrees(math.atan2(b, a)) % 360, 1)
        rows.append(row)
    path = os.path.join(out, f"{label}.csv")
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(path, len(rows), "rows")


def plot(out, csvs):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    names = [p[1] for p in PATCHES]
    fig, axes = plt.subplots(2, 2, figsize=(16, 10))
    colors = plt.get_cmap("tab10")
    for k, path in enumerate(csvs):
        with open(path) as f:
            rows = list(csv.DictReader(f))
        tag = os.path.basename(path).rsplit(".", 1)[0]
        style = ["-", "--", ":", "-."][k % 4]
        for half, keep in ((0, lambda m: m >= 720), (1, lambda m: m < 720)):
            sel = [r for r in rows if keep(int(r["minute"]))]
            if not sel:
                continue
            sel.sort(key=lambda r: int(r["minute"]))
            for i, n in enumerate(names):
                if f"{n}_L" not in sel[0]:
                    continue
                x = [float(r["elevation"]) for r in sel]
                axes[0][half].plot(x, [float(r[f"{n}_L"]) for r in sel], style, color=colors(i), label=f"{n} {tag}" if half == 0 else None)
                axes[1][half].plot(x, [float(r[f"{n}_C"]) for r in sel], style, color=colors(i))
    for half, title in ((0, "evening (sun setting)"), (1, "morning (sun rising)")):
        for row, what in ((0, "CIELAB L* (lightness)"), (1, "CIELAB C*ab (chroma)")):
            ax = axes[row][half]
            ax.set_title(f"{title}: {what}")
            ax.set_xlabel("sun's true elevation (degrees)")
            ax.axvline(-0.833, color="#999", lw=0.8)
            for e in (-6, -12, -18):
                ax.axvline(e, color="#ccc", lw=0.6)
            # Twilight is the subject: the night beyond -24 degrees is flat and only squeezes it.
            ax.set_xlim((16, -24) if half == 0 else (-24, 10))
            ax.grid(alpha=0.3)
    axes[0][0].legend(fontsize=7, ncol=2)
    fig.tight_layout()
    fig.savefig(out, dpi=90)
    print(out)


if __name__ == "__main__":
    args, opts = parse(sys.argv[1:])
    mode = args[0]
    if mode == "capture":
        capture(args[1], args[2], opts)
    elif mode == "measure":
        measure(args[1], args[2])
    elif mode == "plot":
        plot(args[1], args[2:])
