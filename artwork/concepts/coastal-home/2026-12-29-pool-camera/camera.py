"""In Blender 4.5, from repository root, pass -P this_file -- output-directory.
Uses the parked door meshes exported by ../2026-12-29-sofa/tracks.mjs.
No save, export or modification of the source model.
"""
from pathlib import Path
from math import cos, sin, radians
import csv
import json
import runpy
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

measure_only = "--measure" in sys.argv
prepare = "--prepare" in sys.argv
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
sys.argv = ["blender", "--", "--views=", "--samples=18", "--expday=1.5",
            "--scale=65", "--out=" + str(out)]
study = runpy.run_path("bin/render_sea_front_massings.py")
scene = study["scene"]
study["HOURS"]["day"] = ("21 Dec noon", 2026, 12, 21, 720, -8)
study["set_hour"]("day")
for o in study["FIGURE"]:
    o.hide_render = True
home = json.loads(Path("assets/models/home/manifest.json").read_bytes())
pool = home["infinityPool"]["activity"]
camera = pool["camera"]
convert = lambda p: Vector((p[0], -p[2], p[1]))
target = convert(camera["target"])
path = list(map(convert, pool["entranceRoute"]))
tracks = [study["make"](name, "bronze", positions, faces)
          for name, positions, faces in json.loads((out / "tracks.json").read_bytes())]
post = [-5.1, -3.4, -.85, 2., 4., 5.1]
tracks += [study["box"]("top", "bronze", (-5.1,-3.5,5.69), (5.1,-3.4,5.75))]
tracks += [study["box"](f"upper {i}", "bronze", (x-.03,-3.5,3.29), (x+.03,-3.4,5.69))
           for i, x in enumerate(post)]


def tree(objects):
    points, faces = [], []
    for obj in objects:
        offset = len(points)
        points.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        obj.data.calc_loop_triangles()
        faces.extend(tuple(i + offset for i in f.vertices) for f in obj.data.loop_triangles)
    return BVHTree.FromPolygons(points, faces, all_triangles=True)


def approach(objects):
    # Sweep the walker along every segment of the authored pool route.
    # Allow 5 cm for the bronze threshold.
    blockers = []
    for obj in objects:
        if min(v.co.z for v in obj.data.vertices) >= 1.76:
            continue
        if max(v.co.x for v in obj.data.vertices) < -2 or min(v.co.x for v in obj.data.vertices) > 4:
            continue
        if max(v.co.y for v in obj.data.vertices) < -9.5 or min(v.co.y for v in obj.data.vertices) > -1.4:
            continue
        # Test every triangle against the convex swept volume using SAT.
        obj.data.calc_loop_triangles()
        def hit(a,b):
            box = [p+Vector((u,v,z)) for p in (a,b) for u in (-.24,.24)
                   for v in (-.24,.24) for z in (.05,1.75)]
            edges = [Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1)), b-a]
            axes = [e.cross(g) for i,e in enumerate(edges) for g in edges[i+1:]]
            def overlap(tri, axis):
                if axis.length_squared < 1e-14:
                    return True
                t, s = [p.dot(axis) for p in tri], [p.dot(axis) for p in box]
                return max(t) > min(s) and max(s) > min(t)
            for f in obj.data.loop_triangles:
                tri = [obj.matrix_world @ obj.data.vertices[i].co for i in f.vertices]
                if not all(overlap(tri, axis) for axis in axes):
                    continue
                sides = [tri[i]-tri[(i+1)%3] for i in range(3)]
                if overlap(tri, sides[0].cross(sides[1])) and all(
                        overlap(tri, e.cross(f)) for e in sides for f in edges):
                    return True
            return False
        if any(hit(a, b) for a,b in zip(path, path[1:])):
            blockers.append(obj.name)
    return blockers


def ray(yaw, pitch):
    return Vector((sin(yaw)*cos(pitch), -cos(yaw)*cos(pitch), sin(pitch)))


def draw(label, yaw, pitch, length):
    if measure_only:
        return
    eye = target + ray(yaw, pitch)*length
    study["aim"](dict(eye=eye,target=target,fov=camera["fov"]))
    study["render"](out / f"{label}.png")


def world_faces(objects):
    for obj in objects:
        obj.data.calc_loop_triangles()
        for face in obj.data.loop_triangles:
            tri = []
            for i in face.vertices:
                x,y,z = obj.matrix_world @ obj.data.vertices[i].co
                tri.extend((x,z,-y))
            yield tri


def measure(state):
    study["show"](state)
    parts = []
    for obj in study["OPTION_PARTS"][state]:
        if obj.get("massing") == "glass" or (state == "stratum" and obj.name.startswith("living glass")):
            obj.hide_render = True
            continue
        if obj.get("massing") == "terrain":
            continue
        parts.append(obj)
    if state == "stratum":
        for o in tracks:
            scene.collection.objects.link(o)
        parts += tracks
    bpy.context.view_layer.update()
    roof = [o for o in parts if min(v.co.z for v in o.data.vertices) >= 2.5]
    canopy = tree(roof)
    names = [obj.name for obj in roof for face in obj.data.loop_triangles]
    blocked = approach(parts)
    print("ENTRY",state,blocked, flush=True)
    if state == "stratum":
        assert not blocked
    queries = [[camera["yaw"],camera["pitch"],camera["radius"]]]
    for pitch in range(15,86,5):
        queries.extend([radians(deg),radians(pitch),8] for deg in range(360))
    if prepare:
        guards = []
        for obj in roof:
            if not obj.name.startswith("upper "):
                continue
            coords = list(zip(*(obj.matrix_world @ v.co for v in obj.data.vertices)))
            x,y,z = map(min,coords)
            u,v,w = map(max,coords)
            guards.append([[x,z,-v], [u,w,-y]])
        assert len(guards) == (6 if state == "stratum" else 0)
        spec = dict(faces=list(world_faces(roof)), queries=queries, guards=guards)
        (out / f"{state}.json").write_text(json.dumps(spec))
        return []
    data = json.loads((out / f"{state}-arm.json").read_bytes())
    assert data["queries"] == queries
    lengths = data["result"]
    assert len(lengths) == len(queries)
    assert canopy.ray_cast(target, ray(*queries[0][:2]), queries[0][2])[3] is None
    print("LENGTH", state, "start", lengths[0], flush=True)
    if state == "lantern":
        assert lengths[0] < camera["radius"]  # side rays meet the box at the window
    else:
        assert lengths[0] == camera["radius"]
    draw(state+"-default", *queries[0][:2], lengths[0])
    rows = []
    for i, pitch in enumerate(range(15,86,5)):
        hits = []
        failures = 0
        original = 0
        clipped = 0
        for deg in range(360):
            idx = 1 + i*360 + deg
            yaw, angle, radius = queries[idx]
            limit = lengths[idx]
            point, _, triangle, hit = canopy.ray_cast(target, ray(yaw, angle), radius)
            clipped += limit < radius
            if hit is not None:
                hits.append(hit)
                if data["plain"][idx] >= hit:
                    original += 1
                    assert names[triangle].startswith("upper ")
                failures += limit >= hit
                if limit >= hit:
                    print("CROSS", state, pitch, deg, names[triangle], list(point), hit, limit, flush=True)
            if state == "stratum" and pitch == 45 and deg == 328:
                draw("post-before", yaw, angle, data["plain"][idx])
                draw("post-after", yaw, angle, limit)
            if deg == 0 and pitch in (60,70):
                draw(f"{state}-{pitch}", yaw, angle, radius)
                draw(f"{state}-{pitch}-safe", yaw, angle, limit)
                print("LENGTH", state, pitch, limit, flush=True)
        rows.append([state,pitch,sum(h<=6 for h in hits),len(hits),clipped,original,failures])
    return rows


results = []
for name in ("lantern", "wing", "stratum"):
    results += measure(name)
if not prepare:
    with (out / "rays.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["study","pitch_degrees","hits_at_6m","hits_at_8m","shorter_arms","misses_before","misses_after"])
        writer.writerows(results)
    print("CROSSINGS",sum(row[-2] for row in results),sum(row[-1] for row in results))
    assert all(row[-1] == 0 for row in results), [row for row in results if row[-1]]
