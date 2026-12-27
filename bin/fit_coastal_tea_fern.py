"""Fit one fern into the gravel pocket of the retained sunken tea garden (Blender 4.5.9).

From the repository root, run with -- <fresh output directory>. Bake the four
changed leaf materials and export only room-kitchen from the resulting copy.
"""
import hashlib
import json
import math
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path("bin").resolve()))
from fit_coastal_tea_planting_stone import islands, support_at


SOURCE = Path("artwork/coastal-home/coastal-home.blend")
EXPECTED = "b00355550a2454eedc1f7a7c4c12454dc8c50a2080743d52c1d5868e52961650"
PREFIX = "kitchen_garden__"
FERN = "interior Asplenium fern leaf"
BROAD = "interior Strelitzia broadleaf"
GROWTH = {FERN: 54, BROAD: 18, "interior Epipremnum leaf": 4, "dark sage leaf": 3}


def pinnae(bm, local):
    """A curved midrib with alternating pairs of folded, tapering leaflets."""
    # Native offsets in metres. The tallest frond curls above the stone.
    # Lower ones turn toward the deck. Leave the end cushion some air.
    fan = [
        (0.48, 0.08, 0.46, 0.465, 0.10),
        (0.31, 0.175, 0.34, 0.42, -0.12),
        (0.155, 0.145, 0.63, 0.32, 0.15),
        (-0.13, 0.285, 0.32, 0.31, -0.07),
        (-0.29, 0.11, 0.51, 0.43, 0.1),
        (-0.53, 0.103, 0.31, 0.35, -0.16),
        (-0.34, 0.27, 0.26, 0.28, 0.07),
        (-0.27, 0.041, 0.37, 0.43, -0.18),
        (0.39, 0.041, 0.29, 0.335, -0.07),
    ]
    up = Vector((0, 0, 1))
    for index, (dx, dy, height, droop, tilt) in enumerate(fan):
        run = Vector((dx, dy, 0))
        lateral = up.cross(run).normalized()
        root = Vector((-6.505, -6.146, -1.023)) + 0.026 * run.normalized()
        root.x += 0.006 * math.sin(4 * index)

        def point(t):
            return root + run * (t**1.62) + up * ((height + droop) * t + droop * t * (1 - 2 * t))

        def vertex(co):
            return bm.verts.new(local @ co)

        def face(*verts):
            bm.faces.new(verts).smooth = True

        previous = None
        count = 13
        for i in range(count + 1):
            t = i / count
            side = (lateral + up * (tilt + 0.22 * math.sin(index + t * 3))).normalized()
            half = 0.004 - 0.003 * t
            row = [vertex(point(t) + s * half * side) for s in (-1, 1)]
            if previous:
                face(previous[0], row[0], row[1], previous[1])
                if i >= 3:
                    for j, sign in enumerate((-1, 1)):
                        u = t - (0.58 + j * 0.21) / count
                        reach = (0.065 + 0.014 * math.sin(index * 1.81)) * math.sin(math.pi * (u - 0.09)) ** 0.72
                        outward = side * (sign * reach)
                        # A raised vein with a lower tip. The two bases share
                        # the midrib's edge, so no leaflet floats beside it.
                        pitch = (0.086 + 0.018 * math.sin(i * 1.35 + index + sign)) * (1 - 0.5 * u)
                        width = 0.016 - 0.009 * u
                        start = vertex(point(u + pitch * 0.35 - width) + 0.43 * outward)
                        vein = vertex(point(u + pitch * 0.52) + 0.56 * outward + up * 0.007)
                        end = vertex(point(u + pitch * 0.45 + width) + 0.43 * outward)
                        lo = vertex(point(u + pitch * 0.68 - width * 0.66) + 0.79 * outward - up * 0.006)
                        hi = vertex(point(u + pitch * 0.69 + width * 0.62) + 0.79 * outward - up * 0.006)
                        tip = vertex(point(min(1.06, u + pitch)) + outward - up * 0.014)
                        a, b = previous[j], row[j]
                        if j == 1:
                            a, b, start, end, lo, hi = b, a, end, start, hi, lo
                        face(b, a, vein)
                        face(a, start, vein)
                        face(start, lo, vein)
                        face(lo, tip, vein)
                        face(tip, hi, vein)
                        face(hi, end, vein)
                        face(end, b, vein)
            previous = row


def fit(scene):
    garden = {obj.name[len(PREFIX):]: obj for obj in scene.objects if obj.name.startswith(PREFIX)}
    assert len(garden) == 16
    assert abs(support_at(garden["honed travertine"], -6.505, -6.146) + 1.025) < 0.0001
    report = {}
    for key, count in GROWTH.items():
        obj = garden[key]
        mesh = obj.data
        parts = list(islands(mesh))
        assert len(parts) == count and obj["walk"] == "through"
        # The oak boards, stone landing and steps came after the planting.
        # Fit the old moss islands by their bounds, retaining the surface.
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.verts.ensure_lookup_table()
        local = obj.matrix_world.inverted()
        moss = {
            "dark sage leaf": [(-6.86, -6.152, 0.094, 0.059), (-5.713, -6.141, 0.079, 0.047)],
            "interior Epipremnum leaf": [(-6.654, -6.151, 0.078, 0.042), (-6.37, -6.155, 0.064, 0.041), (-7.559, -6.106, 0.069, 0.052)],
        }
        cut = []
        for i, part in enumerate(parts):
            pts = [obj.matrix_world @ mesh.vertices[v].co for v in part]
            x, y, z = min(pts, key=lambda co: co.z)
            if key == BROAD and x < -8.0:
                # Keep the six original leaves together next to the basin.
                for v, co in zip(part, pts):
                    bm.verts[v].co = local @ Vector((-7.787 + 0.70 * (co.x + 8.24), -6.108 + 0.45 * (co.y + 5.02),
                                                      -1.024 + 0.76 * (co.z + 1.023)))
            elif i < len(moss.get(key, [])):
                cx, cy, rx, ry = moss[key][i]
                lo = [min(p[a] for p in pts) for a in range(3)]
                hi = [max(p[a] for p in pts) for a in range(3)]
                for v, co in zip(part, pts):
                    bm.verts[v].co = local @ Vector((cx + rx * (2 * (co.x - lo[0]) / (hi[0] - lo[0]) - 1),
                                                      cy + ry * (2 * (co.y - lo[1]) / (hi[1] - lo[1]) - 1),
                                                      -1.024 + (co.z - lo[2]) * 0.48))
            else:
                cut.extend(part)
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in cut], context="VERTS")
        retained = len(bm.verts)
        if key == FERN:
            pinnae(bm, local)
        bm.normal_update()
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        if mesh.validate(verbose=True):
            raise ValueError(f"Invalid garden geometry in {key}")
        mesh.calc_loop_triangles()
        assert all(t.area >= 1e-9 for t in mesh.loop_triangles)
        if "bakedLighting" in obj:
            del obj["bakedLighting"]
        report[key] = dict(cut=len(cut), retained=retained, triangles=len(mesh.loop_triangles))
    tris = sum(sum(len(p.vertices) - 2 for p in obj.data.polygons) for obj in garden.values())
    assert tris <= 4500
    return {"foliage": report, "triangles": tris}


if __name__ == "__main__":
    dest = Path(sys.argv[-1]).resolve()
    if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != EXPECTED:
        raise RuntimeError("The source has changed. Inspect the islands and deck before refitting.")
    dest.mkdir(parents=True, exist_ok=False)
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE.resolve()))
    bpy.context.view_layer.update()
    proof = fit(bpy.context.scene)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest / "fit.blend"), compress=True, relative_remap=False)
    (dest / "fit.json").write_text(json.dumps(proof, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(proof))
