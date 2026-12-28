"""Make the first Walk timeline from the six local Chromium traces."""
import json
from os import environ
from pathlib import Path
from statistics import median

folder = Path(environ["OUT"])
colors = ["#7794ac", "#326792", "#d4bea1", "#ad491e"]
svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 422">',
    '<title>Waiting to walk</title>',
    '<rect width="900" height="422" fill="#fcfbf8"/>',
    '<g font-family="system-ui, sans-serif" font-size="15" fill="#202d35">',
]


def text(x, y, words, extra=""):
    svg.append(f'<text x="{x}" y="{y}" {extra}>{words}</text>')


def box(x, y, w, h, color):
    if w:
        svg.append(f'<rect x="{x:.2f}" y="{y}" width="{w:.2f}" height="{h}" fill="{color}"/>')


def measure(path):
    trace = json.loads(path.read_text())
    events = trace["events"]

    def when(marker):
        return next(t for t, name in events if name.split(":")[0] == marker)

    start, request, available, click, active = map(when, ["full", "walk", "available", "toggle", "walking"])
    assert start < request < available <= click <= active
    assert not trace["errors"] and trace["field"]["worker"] and "RTX 3080 Ti" in trace["gpu"]
    assert trace["links"] and not trace["repeated"] and trace["avatarId"] == "lizard"
    assert trace["mirror"]["active"] and trace["mirror"]["captures"] > 0 and trace["distance"] > 0
    assert trace["mirror"]["requested"] == [640, 360] and len(trace["timings"]) >= 11
    assert len({name for t, name in events if t <= active and name.startswith("attach:")}) == 11
    if path.stem.startswith("early"):
        assert when("early") < when("builder")
    final = max(t for t, name in events if name.startswith("attach:"))
    interval = [request-start, available-request, click-available, active-click]
    return [*interval, active-start, active-final, when("reply")-when("builder"), when("step")-active,
            trace["frameTiming"]["maximumFrameMs"]]


text(28, 36, "From opening full screen to walking", 'font-size="22" font-weight="600"')
for i, (x, name) in enumerate(zip([28, 195, 399, 628],
                                  ["Find entrance", "Walk unavailable", "Wait for test click", "Click to walking"])):
    box(x, 62, 14, 14, colors[i])
    text(x+22, 75, name)
data = {}
for i in range(1, 4):
    for label in ("button", "earlybutton"):
        tag = f"{label}-{i}"
        data[tag] = measure(folder / (tag + ".json"))
        print(tag, *data[tag])
for label in ("button", "earlybutton"):
    print(label, "medians", *map(median, zip(*(row for tag, row in data.items() if tag.startswith(label)))))
ticks = max(10, 1 + max(row[4] for row in data.values())//1000)
scale = 640 / ticks
left = 162
for t in range(ticks+1):
    x = left+t*scale
    box(x, 117, 1, 257, "#dce2e4")
    text(x, 109, f"{t} s" if not t else t, 'text-anchor="middle"')
for i, (tag, row) in enumerate(data.items()):
    y = 127 + (i//2)*90 + (i%2)*34
    x = left
    text(28, y+16, ("Early worker" if i%2 else "Current") + " " + tag[-1])
    for ms, color in zip(row[:4], colors):
        box(x, y, scale*ms/1000, 21, color)
        x += scale*ms/1000
    text(round(x)+10, y+16, f"{row[4]/1000:.2f} s")
text(28, 401, "Each pair follows the same route. The second pair starts with the early worker.", 'fill="#475f72"')
svg.append("</g></svg>")
(folder / "walk.svg").write_text("\n".join(svg)+"\n", encoding="utf-8")
