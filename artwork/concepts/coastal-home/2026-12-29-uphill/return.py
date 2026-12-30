"""A glance back at the moving roof garden on the return to the gate."""

import csv
import runpy
import subprocess
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

root = Path("artwork/concepts/coastal-home")
# Reuse the proposal and both exact leaf models from the descent, including its
# conservative exclusion of transparent blockers. Restore full sampling below.
sys.argv.extend(["--clear", "--quick"])
s = runpy.run_path(str(root / "2026-12-29-sightlines/sight.py"))
s["args"].remove("--quick")
s["args"].append("--passage")
s["check"].__globals__["opaque"] = s["tree"](s["all_objects"])
out = s["out"]
objects = list(dict.fromkeys(s["plants"] + s["blade"]))
buffers = []
for obj in objects:
    mesh = obj.data
    kind = obj.name.split("_")[-1]
    profile = 0 if kind == "wood" else 2 if kind in ("silver", "sage", "flowers") else 1
    assert all(
        abs(el) < 1e-6
        for row in (obj.matrix_world - obj.matrix_world.Identity(4))
        for el in row
    )
    shape = np.zeros((len(mesh.vertices), 5), dtype=np.float32)
    shape[:, :3] = [tuple(v.co) for v in mesh.vertices]
    for loop in mesh.loops:
        shape[loop.vertex_index, 3] = mesh.uv_layers.active.data[loop.index].uv.x
    shape[:, 4] = profile
    buffers.append(shape)

original = np.vstack(buffers)
original.tofile(out / "roots.bin")
scenarios = [(-1, 0), (360, 0), (900, 0), (900, 13.2), (900, 49.5)]
stations = [17, 16.5, 16, 15.75, 15.5, 15.25, 15, 14.5]
arrivals = [
    (minute, round(start + 0.5 * (17 - i), 3), i)
    for minute, start in scenarios
    for i in stations
]
keys = [f"{minute},{t}" for minute, t, _ in arrivals]
subprocess.run(
    ["node", str(Path(__file__).with_name("lean.mjs")), str(out), *keys], check=True
)


def plant(path):
    moved = np.fromfile(path, dtype=np.float32).reshape(-1, 3)
    assert np.isfinite(moved).all() and len(moved) == len(original)
    travel = np.linalg.norm(moved - original[:, :3], axis=1)
    assert travel[original[:, 3] == 0].max() == 0
    start = 0
    for obj in objects:
        end = start + len(obj.data.vertices)
        obj.data.vertices.foreach_set("co", moved[start:end].ravel())
        obj.data.update()
        start = end
    bpy.context.view_layer.update()
    return round(1000 * travel.max(), 2)


def turn(i, dx, canopies):
    # Allow a taller walker to look straight at all the beds while heading up.
    corner = Vector((0.2, -27.6, 8.25))
    lower = Vector((0.2, -25.3, 6.96))
    higher = Vector((0.2, -30.3, 9.90))
    here = corner.lerp(lower if i >= 15 else higher, abs(i - 15) / 5)
    here += Vector((dx, 0, 0.2))
    s["views"]["back"] = (here, (-0.3, -5.4, 9.75), 73)
    eye, rot, half = s["point"]("back")
    corners = [
        rot.inverted() @ (obj.matrix_world @ Vector(p) - eye)
        for obj in objects
        for p in obj.bound_box
    ]
    assert all(
        p.z < 0 and abs(p.x / p.z) < 1.44 * half and abs(p.y / p.z) < half
        for p in corners
    )
    rows = [500 * (1 + p.y / (p.z * half)) for p in corners]
    vertical = range(max(0, int(min(rows)) - 2), min(1000, int(max(rows)) + 3))
    result = s["check"]("back", canopies, vertical)
    assert result[1:3] == [1440, 1000] and result[3] > 0
    return result[3:]


with (out / "return.csv").open("w", newline="") as file:
    w = csv.writer(file, lineterminator="\n")
    w.writerow(
        [
            "minute",
            "seconds",
            "station",
            "side_m",
            "max_mm",
            "study",
            "bedroom",
            "gym",
            "unblocked",
            "full",
            "blade",
            "changed",
        ]
    )
    for key, (minute, t, i) in zip(keys, arrivals):
        maximum = plant(out / (key + ".bin"))
        gaps = list(s["g"]["check_faces"](objects).values())
        canopies = [s["tree"](group) for group in [s["plants"], s["blade"]]]
        for dx in [-0.4, 0, 0.4]:
            row = [minute, t, i, dx, maximum, *gaps, *turn(i, dx, canopies)]
            print("RETURN", row, flush=True)
            w.writerow(row)
        file.flush()
