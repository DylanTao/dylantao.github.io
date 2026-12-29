"""Render the proposed sea front looking at the supper stair.

Run Blender 4.5 from the project root in background mode with
--factory-startup --disable-autoexec --python-exit-code 1 -P this_file -- output_dir
"""
from pathlib import Path
import runpy
import sys

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
sys.argv = ["blender", "--", "--views=", "--samples=16", "--expday=1.5",
            "--scale=65", "--out=" + str(out)]
study = runpy.run_path("bin/render_sea_front_massings.py")

def check(state):
    study["show"](state)
    for name in ("core_listening_gallery_handrail", "core_listening_gallery_bronze"):
        rails = study["named"](name)
        assert rails and all(not o.hide_render for o in rails), (state, name)

    # Sweep the walker's bounding box along the flat approach, each tread,
    # then the turn onto the upper deck. Coordinates in metres, Z up.
    route = [(-7.73, -7.73, 4.50, 5.34, 0)]
    for i in range(18):
        route.append((-7.73, -7.73, 5.34 + .28*i, 5.34 + .28*(i+1), 3.062*(i+1)/18))
    route += [(-7.73, -7.73, 10.38, 10.75, 3.062), (-9.15, -7.73, 10.75, 10.75, 3.062)]
    ends = []
    flanks = []
    for obj in study["OPTION_PARTS"][state]:
        if obj.get("massing") == "terrain":
            continue
        xyz = list(zip(*(obj.matrix_world @ v.co for v in obj.data.vertices)))
        x0, y0, z0 = map(min, xyz)
        x1, y1, z1 = map(max, xyz)
        if obj.name.startswith("terrace edge"):
            ends.append(x0)
            assert abs(y0-4.77) < .001 and abs(z1-1.05) < .001
        if obj.name.startswith(("bar flank", "bar parapet")):
            flanks.append(x1)
        for j, (a, b, c, d, z) in enumerate(route):
            if (x1 > a-.24 and x0 < b+.24 and y1 > c-.24 and y0 < d+.24
                    and z1 > z+.001 and z0 < z+1.75):
                raise AssertionError((state, obj.name, j, x0, y0, z0, x1, y1, z1))
    assert abs(min(ends) + 7.24) < .001, ends
    assert len(flanks) == 2 and max(flanks) <= -8.399, flanks
    print(state, len(route), "sweeps clear, existing rails visible", flush=True)


for state in ("stratum", "lantern", "wing"):
    check(state)
study["show"]("stratum")
for o in study["FIGURE"]:
    o.hide_render = True
# Give all the modeled panes the same visible edge for this check.
for o in study["OPTION_PARTS"]["stratum"]:
    if o.get("massing") == "edge":
        o.data.materials[0] = study["MAT"]["glass"]
study["HOURS"]["day"] = ("21 Dec noon", 2026, 12, 21, 720, -8)
study["set_hour"]("day")
for view, eye, target, fov in [
    ("entry", [-7.3,2.04,1.51],[-7.76,5.28,1.22],70),
    ("stair", [-7.72,7.53,2.87],[-7.73,11.29,3.60],68),
    ("landing", [-7.73,10.93,4.62],[-8.65,8.21,2.55],76),
    ("water", [-4.7,12.5,2.93],[-8.75,8.65,2.65],64),
]:
    study["aim"](dict(eye=eye,target=target,fov=fov))
    study["render"](out / f"{view}.png")
