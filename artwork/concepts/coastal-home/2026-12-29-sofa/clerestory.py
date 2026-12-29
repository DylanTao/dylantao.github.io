"""Overlay the fitted bronze rails exported by tracks.mjs in the front study.
From repo root run blender -b --factory-startup --disable-autoexec
--python-exit-code 1 -P this_file -- output_directory.
"""
import json
from pathlib import Path
import runpy
import sys
import bpy

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
sys.argv = ["blender", "--", "--views=", "--samples=22", "--expday=1.5",
            "--scale=65", "--out=" + str(out)]
study = runpy.run_path("bin/render_sea_front_massings.py")
study["show"]("stratum")
scene = study["scene"]
study["HOURS"].update(day=("21 Dec noon", 2026, 12, 21, 720, -8),
                      dusk=("21 Dec dusk", 2026, 12, 21, 1015, -8))
for o in study["FIGURE"]:
    o.hide_render = True
removed = []
for o in study["OPTION_PARTS"]["stratum"]:
    if o.name.startswith("living glass"):
        removed.append(o.name)
        o.hide_render = True
    if o.get("massing") == "glass":
        o.hide_render = True
assert len(removed) == 11, removed
# All lower glazing is clear. The browser blades and bronze are measured
# from the delivered shell. Keep the same structure in both alternatives.
for name, positions, faces in json.loads((out / "tracks.json").read_text()):
    obj = study["make"](name, "bronze", positions, faces)
    scene.collection.objects.link(obj)
for bays, posts in [("seven", [-5.1 + i*10.2/7 for i in range(8)]),
                    ("five", [-5.1, -3.4, -.85, 2., 4., 5.1])]:
    members = [study["box"]("top", "bronze", (-5.1,-3.5,5.69), (5.1,-3.4,5.75))]
    for i, x in enumerate(posts):
        members.append(study["box"](f"upper {i}", "bronze", (x-.03,-3.5,3.29), (x+.03,-3.4,5.69)))
    for o in members:
        scene.collection.objects.link(o)
    for hour, view, eye, target, fov in [
        ("day","pool",[.12,4.6,1.54],[.12,-3.5,2.51],52),
        ("dusk","sofa",[.1,-8.56,.84],[.1,-1,1.24],68),
        ("day","approach",[2.6,1.8,1.56],[-.2,-4.4,2.38],69),
    ]:
        study["set_hour"](hour)
        study["aim"](dict(eye=eye, target=target, fov=fov))
        study["render"](out / f"{bays}-{view}.png")
    for o in members:
        scene.collection.objects.unlink(o)
