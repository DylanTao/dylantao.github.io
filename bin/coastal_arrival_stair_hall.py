"""Open the clifftop stair to the sky and to the hall it was hiding, and give Private living a bar.

Sirui walked the house on December 6, 2026. Of the stair he said: "i feel i might hit my head",
"too closed here, feel very hard to breath and too compress spatially", "weirdly dark". Of the
guarded hole at the back of Private living: "ugly geometry ... could be counter space with wooden,
nice minifridge and mini-bar setup".

What stood there: the straight stair of October 25 (bin/coastal_arrival_straight_b.py) ran its whole
length inside a stone tube, a lid 2.2 m above the pitch line between two walls 2.95 m apart. The
tube passed straight through the hall of October 24 (bin/coastal_arrival_hall.py), a room 6.7 m
square and 6 m high with three round skylights and a light well that climbs to the garden pavilion,
and sealed it off. Where the tube rose through the upper floor it left a sloped slab in a guarded
hole.

What this builds, top to bottom:
  the court   The upper flight and its landing lose their lid and the earth over it. The two walls
              rise to a level kerb just above the garden, with a bronze guard; the sky is overhead.
  the gate    Under the garden path the stair passes through a short gate, 2.6 m above the pitch.
  the hall    Inside the old hall the lid and the wall on the water side are gone. The stair runs
              beside six planted beds that climb with it under the light well, the three skylights
              overhead; the wall on the other side rises to the ceiling and carries the handrail.
  the passage The last flight and the level approach under the house keep their low lid: a short
              compression before the pivot door and the sea, as chosen on October 25.
  the rail    One oak handrail down the whole stair with a light line under it.
  the bar     In Private living the hole is floored and a timber bar with a stone top, a small
              fridge, a bottle rack and a lit shelf stands over the stair lid where it rises.

The treads, their support, the rill, the pivot door and the 61 route stations are not touched.

Coordinates in this file are the web scene's (x north, y up, z inland); meshes are written in the
house file's own frame (x, -z, y).

Preview (renders PNGs, saves nothing):
    blender -b --factory-startup artwork/coastal-home/coastal-home.blend \
        --python bin/coastal_arrival_stair_hall.py -- --preview=<directory> [--daylight]  (a short Cycles study; Blender's Cycles add-on claims any --cycles* option) [--views=a,b]
Install into the opened file (saves it; refuses a second run; writes a receipt for
bin/verify_coastal_arrival_straight_b.py):
    blender -b --factory-startup --python-exit-code 1 artwork/coastal-home/coastal-home.blend \
        --python bin/coastal_arrival_stair_hall.py -- --install --receipt=<file.json>
"""

import hashlib
import json
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))

VERSION = 1
EXPECTED_SOURCE = "55860de252da1c18429b138f8039b4e49f073cdb2854ddae8375218091320483"
PREFIX = "core_arrival_C"
BAR_PREFIX = "core_private_bar"
SEED = 20261206
CLEAR = 0.002  # separate things keep this gap: no crossing and no coincident faces

# The stair of October 25, from bin/coastal_arrival_straight_b.py.
AXIS, RISE = 0.195, 8.3 / 48
WALL_W_OUT, WALL_W_IN = -1.705, -1.595
WALL_E_IN, WALL_E_OUT = 1.345, 1.455
BORE_W, BORE_E = -1.775, 1.525
RILL_OUT = -1.565
PITCH = ((14.42, 0.0), (18.62, 15 * RISE), (20.02, 15 * RISE), (24.50, 31 * RISE), (25.90, 31 * RISE), (30.66, 8.3))
OLD_ROOF = (
    (11.55, 2.14),
    (14.42, 2.14),
    (18.62, 15 * RISE + 2.2),
    (20.02, 15 * RISE + 2.2),
    (24.50, 31 * RISE + 2.2),
    (25.90, 31 * RISE + 2.2),
    (30.66, 10.5),
    (31.86, 10.5),
)

# The hall of October 24, from ray casts on the house file 55860de2. Its seaward wall is bare rock
# 4 cm behind the nominal plane, with the cut of an older stair in it; so is part of its inland wall.
HALL_W, WELL_E = -3.40, -2.20
HALL_SEA_ROCK, HALL_SEA = 16.36, 16.40
HALL_INLAND, HALL_INLAND_ROCK = 23.00, 23.04
HALL_CEILING = 6.04

# This design.
GATE_RISE = 2.60  # the gate lid above the pitch line; the tube had 2.20
GATE_SEA = 21.45  # the gate begins clear of the third skylight
BRIDGE_SEA, COURT_SEA = 24.46, 24.62  # the beam that carries the edge of the garden path
COURT_INLAND, COURT_END = 27.62, 27.60  # where the glass canopy of the porch already left the stair open
RAIL_X, RAIL_ABOVE_PITCH, RAIL_ABOVE_FLOOR = 1.264, 1.132, 0.96  # continues the oak rail of the porch
# Six beds stepping behind one kerb that follows the stair's pitch 0.55 m above it (December 7: the
# beds' own edges made a sawtooth beside the rill). Each bed's gravel lies 2 cm under the kerb at
# its seaward end; the third lies along the landing.
KERB_ABOVE, KERB_W = 0.55, -1.692
BEDS = (
    (16.40, 17.50, 1.753),
    (17.50, 18.62, 2.432),
    (18.62, 20.02, 2.950),
    (20.02, 21.14, 3.124),
    (21.14, 22.26, 3.816),
    (22.26, 23.00, 4.508),
)

# Private living, from ray casts: the hole in the upper floor behind the old guard.
SLOT_W, SLOT_E, SLOT_SEA, SLOT_INLAND = -2.04, 2.04, 14.50, 15.60
FLOOR_TOP, BOARD_UNDER, SLAB_TOP, SLAB_UNDER = 2.602, 2.581, 2.578, 2.36
BOARD_FIRST, BOARD_PITCH, BOARD_WIDTH, BOARD_SEA, BOARD_INLAND = -1.971, 0.2629, 0.2615, 14.479, 15.579
BACK_WALL = 15.62
BAR_W, BAR_E, BAR_FRONT, BAR_TOP = -2.038, 1.92, 14.90, 3.524

MATERIALS = {
    # One family for what is added to the rock (the house review, December 7): sandstone as found,
    # cedar where a hand touches, thin dark bronze for edges and rails, and glass.
    "dressed": "La Jolla bluff sandstone",
    "cedar": "cedar wood",
    "sandstone": "golden coastal sandstone",
    "gravel": "warm sandstone bedding",  # crushed bluff sandstone; the pea gravel material ships two textures (50 kB)
    "rock": "wet greenstone",
    "moss": "interior Epipremnum leaf",
    "moss_dark": "dark sage leaf",
    "fern": "interior Asplenium fern leaf",
    "woodfern": "coastal wood fern",
    "bark": "bath maple grey bark",
    "leaf": "bath maple tea-green leaf",
    "leaf_tip": "bath maple copper leaf",
    "oak": "pale oak",
    "bronze": "dark bronze",
    "glow": "estate warm opal diffuser",
    "ash": "honey ash",
    "smoked": "bar smoked oak",
    "counter": "honed travertine",
    "slab": "chalk limestone",
    "steel": "satin appliance stainless",
    "black_glass": "tv black glass",
    "amber": "bar amber bottle",
    "olive": "bar olive bottle",
    "glass": "coffee hopper glass",
    "brass": "brushed brass",
    "nickel": "polished nickel",
    "paper": "library warm paper edges",
    "cloth_clay": "library clay cloth",
    "cloth_olive": "library olive cloth",
    "cloth_slate": "library slate cloth",
    "celadon": "celadon glaze",
    "skyglass": "facade low-iron glass",
}
RAIL_GLOW, SHELF_GLOW, BED_GLOW = "arrival-handrail", "private-bar-shelf", "arrival-bed-light"
# What each tagged object carries into the web scene. Leaves, stones and small ware stay out of the
# static light field's triangles (noOcclusion); nobody collides with leaves, ware or the rail.
TAGS = {
    "": {},
    "plants": {"walk": "through", "noOcclusion": True},
    "rocks": {"noOcclusion": True},
    "rail": {"walk": "through", "noOcclusion": True},
    # The guards replace the court's solid honey-ash balustrade: walking stops at them, though they
    # are too slender to shade the static light field.
    "guard": {"walk": "solid", "noOcclusion": True},
    "ware": {"walk": "through", "noOcclusion": True},
    "rail_light": {"walk": "through", "installationGlow": RAIL_GLOW},
    "shelf_light": {"walk": "through", "installationGlow": SHELF_GLOW},
    "bed_light": {"walk": "through", "noOcclusion": True, "installationGlow": BED_GLOW},
}


def line(points, z):
    """Height of a polyline of (z, y) stations at z."""
    if z <= points[0][0]:
        return points[0][1]
    for (z0, y0), (z1, y1) in zip(points, points[1:]):
        if z <= z1:
            return y0 + (y1 - y0) * (z - z0) / (z1 - z0)
    return points[-1][1]


def pitch(z):
    return line(PITCH, z)


def old_roof(z):
    return line(OLD_ROOF, z)


def gate_roof(z):
    return pitch(z) + GATE_RISE


COURT_TOP = old_roof(COURT_INLAND) - 0.001  # the level kerb meets the old wall top where the porch begins


def native(point):
    return Vector((point[0], -point[2], point[1]))


class Parts:
    """One bmesh per (group, role, tag): the house gains one object per material, as its neighbours have."""

    def __init__(self):
        self.meshes = {}

    def of(self, role, group=PREFIX, tag=""):
        key = (group, role, tag)
        if key not in self.meshes:
            self.meshes[key] = bmesh.new()
        return self.meshes[key]


def box(bm, lo, hi, bevel=0.0, segments=1, smooth=False, shear=0.0):
    """A box. With shear its height follows a slope along z, measured from its middle."""
    lo, hi = Vector(lo), Vector(hi)
    assert all(a < b for a, b in zip(lo, hi)), (tuple(lo), tuple(hi))
    made = bmesh.ops.create_cube(bm, size=1.0)["verts"]
    size, centre = hi - lo, (lo + hi) / 2
    for vert in made:
        vert.co = Vector((vert.co.x * size.x, vert.co.y * size.y + shear * vert.co.z * size.z, vert.co.z * size.z)) + centre
    faces = {face for vert in made for face in vert.link_faces}
    if bevel > 0:
        edges = {edge for face in faces for edge in face.edges}
        result = bmesh.ops.bevel(bm, geom=list(edges), offset=bevel, segments=segments, profile=0.5, affect="EDGES")
        faces = set(result["faces"]) | {face for face in faces if face.is_valid}
    for face in faces:
        if face.is_valid:
            face.smooth = smooth
    return faces


def prism(bm, outline, lo, hi, along="x"):
    """A closed solid: an outline swept between lo and hi. Along x the outline is (z, y); along z it is (x, y)."""
    clean = []
    for point in outline:
        if not clean or abs(clean[-1][0] - point[0]) > 1e-9 or abs(clean[-1][1] - point[1]) > 1e-9:
            clean.append(point)
    if abs(clean[0][0] - clean[-1][0]) < 1e-9 and abs(clean[0][1] - clean[-1][1]) < 1e-9:
        clean.pop()
    place = (lambda a, b, s: (s, b, a)) if along == "x" else (lambda a, b, s: (a, b, s))
    near = [bm.verts.new(place(a, b, lo)) for a, b in clean]
    far = [bm.verts.new(place(a, b, hi)) for a, b in clean]
    faces = [bm.faces.new(near), bm.faces.new(list(reversed(far)))]
    count = len(clean)
    for i in range(count):
        j = (i + 1) % count
        faces.append(bm.faces.new((near[j], near[i], far[i], far[j])))
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def tube(bm, a, b, radius, segments=10, top_radius=None, caps=True, smooth=True):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    side = axis.cross(Vector((0, 1, 0)))
    if side.length < 1e-4:
        side = axis.cross(Vector((1, 0, 0)))
    side.normalize()
    other = axis.cross(side)
    rings = []
    for centre, r in ((a, radius), (b, radius if top_radius is None else top_radius)):
        rings.append([bm.verts.new(centre + (side * math.cos(math.tau * k / segments) + other * math.sin(math.tau * k / segments)) * r) for k in range(segments)])
    faces = []
    for k in range(segments):
        j = (k + 1) % segments
        face = bm.faces.new((rings[0][k], rings[0][j], rings[1][j], rings[1][k]))
        face.smooth = smooth
        faces.append(face)
    if caps:
        faces.append(bm.faces.new(list(reversed(rings[0]))))
        faces.append(bm.faces.new(rings[1]))
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def lathe(bm, base, stations, segments=10, smooth=True, axis="y"):
    """A turned shape: stations are (radius, distance along the axis from base). The axis is y, or -z for a thing lying down."""
    base = Vector(base)
    rings = []
    for radius, run in stations:
        ring = []
        for k in range(segments):
            c, s = radius * math.cos(math.tau * k / segments), radius * math.sin(math.tau * k / segments)
            ring.append(bm.verts.new(base + (Vector((c, run, s)) if axis == "y" else Vector((c, s, -run)))))
        rings.append(ring)
    faces = []
    for low, high in zip(rings, rings[1:]):
        for k in range(segments):
            j = (k + 1) % segments
            face = bm.faces.new((low[k], high[k], high[j], low[j]))
            face.smooth = smooth
            faces.append(face)
    faces.append(bm.faces.new(rings[0]))
    faces.append(bm.faces.new(list(reversed(rings[-1]))))
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def blob(bm, centre, radii, rng, wobble=0.08, dome=False, sunk=0.25, subdivisions=2):
    """A rounded stone standing on a flat foot at centre, or with dome a moss mound open underneath."""
    made = bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)["verts"]
    if dome:
        bmesh.ops.delete(bm, geom=[vert for vert in made if vert.co.z < -0.02], context="VERTS")
        made = [vert for vert in made if vert.is_valid]
    floor = 0.0 if dome else -sunk
    for vert in made:
        swell = 1.0 + wobble * (rng.random() - 0.5) * 2
        # The icosphere is made z-up; here y is up.
        vert.co = Vector((vert.co.x * radii[0] * swell, (max(vert.co.z, floor) - floor) * radii[1], vert.co.y * radii[2] * swell)) + Vector(centre)
    faces = {face for vert in made for face in vert.link_faces}
    for face in faces:
        face.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=list(faces))


def frond(bm, root, heading, length, width, rise, arch, fold=0.18, stations=6):
    """A strap leaf: it leaves the root at rise degrees above level and arches over by arch degrees."""
    forward = Vector((math.cos(heading), 0.0, math.sin(heading)))
    side = Vector((-forward.z, 0.0, forward.x))
    point = Vector(root)
    rows = []
    step = length / stations
    for i in range(stations + 1):
        t = i / stations
        elevation = math.radians(rise - arch * t * t)
        half = 0.5 * width * max(0.0, math.sin(math.pi * t**0.72)) ** 0.85 + 0.006
        crease = Vector((0, fold * half, 0))
        rows.append((bm.verts.new(point - side * half + crease), bm.verts.new(point), bm.verts.new(point + side * half + crease)))
        point = point + (forward * math.cos(elevation) + Vector((0, math.sin(elevation), 0))) * step
    for a, b in zip(rows, rows[1:]):
        for face in (bm.faces.new((a[0], b[0], b[1], a[1])), bm.faces.new((a[1], b[1], b[2], a[2]))):
            face.smooth = True


def fern(bm, at, rng, leaves=9, reach=0.5):
    for i in range(leaves):
        heading = math.tau * (i + rng.random() * 0.6) / leaves
        frond(
            bm,
            Vector(at) + Vector((math.cos(heading), 0, math.sin(heading))) * 0.02,
            heading,
            reach * rng.uniform(0.72, 1.08),
            reach * rng.uniform(0.2, 0.27),
            rng.uniform(52, 78),
            rng.uniform(58, 96),
        )


def sweep(bm, centres, across, along, segments=8, x=RAIL_X, offset=0.0):
    """An oval section carried down a path of (z, y) centres in the long section of the stair."""
    rings = []
    for i, (z, y) in enumerate(centres):
        prev, following = centres[max(0, i - 1)], centres[min(len(centres) - 1, i + 1)]
        tangent = Vector((following[0] - prev[0], following[1] - prev[1])).normalized()
        normal = Vector((-tangent.y, tangent.x))  # a quarter turn from the path, in (z, y)
        if normal.y < 0:
            normal = -normal
        centre = Vector((z, y)) + normal * offset
        ring = []
        for k in range(segments):
            angle = math.tau * k / segments
            lateral, radial = across * math.cos(angle), along * math.sin(angle)
            ring.append(bm.verts.new((x + lateral, centre.y + radial * normal.y, centre.x + radial * normal.x)))
        rings.append(ring)
    faces = [bm.faces.new(rings[0]), bm.faces.new(list(reversed(rings[-1])))]
    for low, high in zip(rings, rings[1:]):
        for k in range(segments):
            j = (k + 1) % segments
            face = bm.faces.new((low[k], high[k], high[j], low[j]))
            face.smooth = True
            faces.append(face)
    bmesh.ops.recalc_face_normals(bm, faces=faces)


# ---------------------------------------------------------------------------------------------
# Working on the house file's own objects.

GLASSY = ("glass", "bottle", "diffuser")  # what the static light field does not count as an occluder


def triangles_of(ob):
    return sum(len(polygon.vertices) - 2 for polygon in ob.data.polygons)


def counts_as_occluder(ob):
    if ob.type != "MESH" or ob.get("noOcclusion") or ob.get("shadowOnly"):
        return False
    return not any(key in material.name.lower() for material in ob.data.materials if material for key in GLASSY)


def web_object(name, build, material=None, scene=None):
    """A temporary solid built in the web frame by build(bm) and written in the house frame."""
    scene = scene or bpy.context.scene
    bm = bmesh.new()
    build(bm)
    for vert in bm.verts:
        vert.co = native(vert.co)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="EAR_CLIP")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if material is not None:
        mesh.materials.append(material)
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    return ob


def discard(ob):
    mesh = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    if mesh.users == 0:
        bpy.data.meshes.remove(mesh)


def tidy(ob):
    """Dissolve the coplanar seams a Boolean leaves and refuse an open result."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), use_dissolve_boundaries=False, verts=bm.verts[:], edges=bm.edges[:], delimit={"MATERIAL"})
    bad = sum(not edge.is_manifold for edge in bm.edges)
    if bad:
        bm.free()
        raise RuntimeError(f"{ob.name} has {bad} edges that are not manifold after the Boolean")
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def apply_boolean(target, tool, operation):
    from coastal_shell import boolean

    name, keep = target.name, {key: target[key] for key in target.keys()}
    boolean(target, tool, operation)
    discard(tool)
    tidy(target)
    if target.name != name:
        raise RuntimeError(f"the Boolean renamed {name}")
    for key, value in keep.items():
        target[key] = value


def islands(bm):
    seen, found = set(), []
    for vert in bm.verts:
        if vert in seen:
            continue
        stack, group = [vert], []
        seen.add(vert)
        while stack:
            a = stack.pop()
            group.append(a)
            for edge in a.link_edges:
                b = edge.other_vert(a)
                if b not in seen:
                    seen.add(b)
                    stack.append(b)
        found.append(group)
    return found


def web_bounds(ob, verts):
    points = [ob.matrix_world @ vert.co for vert in verts]
    points = [(p.x, p.z, -p.y) for p in points]
    return tuple(min(p[i] for p in points) for i in range(3)), tuple(max(p[i] for p in points) for i in range(3))


def delete_islands(ob, doomed):
    """Delete each connected island whose web-frame bounds satisfy doomed(lo, hi); return (removed, kept)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    removed, kept = [], []
    for group in islands(bm):
        lo, hi = web_bounds(ob, group)
        (removed if doomed(lo, hi) else kept).append((group, lo, hi))
    bmesh.ops.delete(bm, geom=[vert for group, _, _ in removed for vert in group], context="VERTS")
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return [(lo, hi) for _, lo, hi in removed], [(lo, hi) for _, lo, hi in kept]


def cast_up(scene, depsgraph, x, y, z, far=6.0):
    hit, location, _, _, ob, _ = scene.ray_cast(depsgraph, native((x, y, z)), Vector((0, 0, 1)), distance=far)
    return (location.z, ob.name) if hit else (None, None)


def cast_down(scene, depsgraph, x, y, z, far=2.0):
    hit, location, _, _, ob, _ = scene.ray_cast(depsgraph, native((x, y, z)), Vector((0, 0, -1)), distance=far)
    return (location.z, ob.name) if hit else (None, None)


def simplify(points, tolerance=0.0005):
    """Drop points on a straight run. A chord may pass below a dropped point by the tolerance, never above it."""
    kept, anchor = [points[0]], 0
    while anchor < len(points) - 1:
        best = anchor + 1
        for candidate in range(anchor + 2, len(points)):
            (z0, y0), (z1, y1) = points[anchor], points[candidate]
            fits = True
            for z, y in points[anchor + 1 : candidate]:
                chord = y0 + (y1 - y0) * (z - z0) / (z1 - z0)
                if chord > y + 1e-7 or chord < y - tolerance:
                    fits = False
                    break
            if fits:
                best = candidate
        kept.append(points[best])
        anchor = best
    return kept


def change_existing(scene):
    """Cut the rock, trim the tube, raise its walls, clear the stray planting and the old guard."""
    from coastal_arrival_straight_b import excavation_scope
    from coastal_embedded_lift_cut import splice_cut

    objects = bpy.data.objects
    touched = [
        "core__golden coastal sandstone",
        "core_arrival_B_continuous_soffit",
        "core_entry_leaf_outlet__dark bronze",
        "core_arrival_B_west_wall",
        "core_arrival_B_east_wall",
        "core_entry_landscape_grass",
        "core_entry_landscape_grass_light",
        "core_entry_landscape_seedheads",
        "core_arrival_living__brushed brass",
        "core_arrival_living__honey ash",
    ]
    missing = [name for name in touched if objects.get(name) is None]
    if missing:
        raise RuntimeError(f"the house file lacks {missing}")
    before = {name: (triangles_of(objects[name]), counts_as_occluder(objects[name])) for name in touched}
    occluders_before = {ob.name: triangles_of(ob) for ob in objects if counts_as_occluder(ob)}
    report = {}

    # 1. The rock over the gate and the court. One cutter, 5 mm wider than the old bore, its floor on
    # the old lid line so that no new face lies on an old one.
    cliff = objects["core__golden coastal sandstone"]
    outline = [
        (21.45, old_roof(21.45)),
        (24.50, old_roof(24.50)),
        (25.90, old_roof(25.90)),
        (27.70, old_roof(27.70)),
        (27.70, 12.0),
        (24.46, 12.0),
        (24.46, pitch(24.46) + 2.73),
        (21.45, pitch(21.45) + 2.73),
    ]
    cutter = web_object("Arrival C excavation", lambda bm: prism(bm, outline, -1.78, 1.53), cliff.data.materials[0], scene)
    boxes = [
        ((-1.78, -24.46, old_roof(21.45)), (1.53, -21.45, pitch(24.46) + 2.73)),
        ((-1.78, -27.70, old_roof(24.46)), (1.53, -24.46, 12.0)),
    ]
    def tolerant(target, tool, operation):
        """Exact on the faces near the tool only. Plain Exact on the whole cliff returns a collapsed
        mesh (609 faces, none near the cut) for the cut in the passage mouth, and Exact with
        self-intersection retessellates the whole old wall around it. Here the faces whose bounds
        come within 0.3 m of the tool are cut as an open surface (hole tolerant) and joined back
        to the untouched rest, keeping every face and vertex attribute for splice_cut's custody."""
        corners = [tool.matrix_world @ Vector(c) for c in tool.bound_box]
        lo = Vector([min(c[i] for c in corners) - 0.3 for i in range(3)])
        hi = Vector([max(c[i] for c in corners) + 0.3 for i in range(3)])
        local = target.copy()
        local.data = target.data.copy()
        bpy.context.collection.objects.link(local)
        world = target.matrix_world
        for keep_local, ob in ((True, local), (False, target)):
            bm = bmesh.new()
            bm.from_mesh(ob.data)
            doomed = []
            for face in bm.faces:
                points = [world @ v.co for v in face.verts]
                near = all(min(p[i] for p in points) <= hi[i] and max(p[i] for p in points) >= lo[i] for i in range(3))
                if near != keep_local:
                    doomed.append(face)
            bmesh.ops.delete(bm, geom=doomed, context="FACES")
            bm.to_mesh(ob.data)
            bm.free()
        bpy.context.view_layer.objects.active = local
        modifier = local.modifiers.new("stair hall " + operation.lower(), "BOOLEAN")
        modifier.operation, modifier.solver, modifier.object = operation, "EXACT", tool
        modifier.use_hole_tolerant = True
        modifier.material_mode = "TRANSFER"
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        bm = bmesh.new()
        bm.from_mesh(local.data)
        # Exact leaves zero-area needles where three planes meet; collapse their shortest edge.
        needles = [face for face in bm.faces if face.calc_area() < 1e-8]
        if needles:
            short = [min(face.edges, key=lambda edge: edge.calc_length()) for face in needles]
            bmesh.ops.dissolve_degenerate(bm, dist=max(edge.calc_length() for edge in short) + 1e-6, edges=list(set(short)))
            print(f"STAIRHALL collapsed {len(needles)} zero-area faces left by the Boolean")
        bm.to_mesh(local.data)
        bm.free()
        bm = bmesh.new()
        bm.from_mesh(target.data)
        bm.from_mesh(local.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
        bm.to_mesh(target.data)
        bm.free()
        target.data.update()
        discard(local)

    def splice(cutter, boxes, label, solver=None):
        touches, distance = excavation_scope(boxes)
        limit = 0.95
        extra = {"solver": solver} if solver else {}
        try:
            custody = splice_cut(cliff, cutter, touches_cut=touches, cut_distance=distance, seam_limit=limit, **extra)
        except RuntimeError as error:
            text = str(error)
            if "excavation seam reaches" not in text:
                raise
            reached = float(text.split("reaches ")[1].split(" m")[0])
            limit = math.ceil((reached + 0.005) * 100) / 100
            print(f"STAIRHALL splice_cut refused {label} at 0.95 ({text}); raising the seam limit to {limit:.2f}")
            custody = splice_cut(cliff, cutter, touches_cut=touches, cut_distance=distance, seam_limit=limit, **extra)
        discard(cutter)
        print(f"STAIRHALL rock cut {label}: seam limit {limit:.2f}, source seam {custody['sourceSeamReach']:.3f}, result seam {custody['resultSeamReach']:.3f}, new faces {custody['newCutFaces']}")
        return {"seamLimit": limit, **{k: v for k, v in custody.items() if k not in ("before", "after")}}

    report["rockCut"] = splice(cutter, boxes, "over the gate and the court")

    # 1b. Not in the brief: a wedge of the old hall's seaward rock wall (z 15.95 to 16.36) was left
    # standing over the rill and 11 cm over the west edge of the treads (to x -0.79, up to y 2.2),
    # right in the passage mouth that the new liner frames. It is cut away above the kerbs and
    # treads, and below the old lid line, so nothing above the passage changes.
    # The cut stops at x -1.528: west of it the old wall's end face folds back on itself (a sliver
    # facing the wrong way at z 16.36, x -1.731 to -1.534) and any cut through it leaves a T-junction.
    # The 7 cm left reads as the jamb of the passage mouth.
    wedge_sea, wedge_inland = 15.90, 16.38
    rill_floor = [(wedge_sea, pitch(wedge_sea) + 0.032), (wedge_inland, pitch(wedge_inland) + 0.032)]
    lid_line = [(wedge_inland, old_roof(wedge_inland) - 0.005), (wedge_sea, old_roof(wedge_sea) - 0.005)]
    treads = [(wedge_sea, 6 * RISE + 0.002), (16.10, 6 * RISE + 0.002), (16.10, 7 * RISE + 0.002), (wedge_inland, 7 * RISE + 0.002)]

    cutter = web_object("Arrival C mouth wedge", lambda bm: prism(bm, rill_floor + lid_line, WEDGE_WEST, -0.906), cliff.data.materials[0], scene)
    boxes = [((WEDGE_WEST, -wedge_inland, pitch(wedge_sea) + 0.032), (-0.906, -wedge_sea, old_roof(wedge_inland) - 0.005))]
    report["mouthWedgeCut"] = [splice(cutter, boxes, "of the wedge over the rill", tolerant)]
    cutter = web_object("Arrival C mouth wedge over the treads", lambda bm: prism(bm, treads + lid_line, -0.908, -0.78), cliff.data.materials[0], scene)
    boxes = [((-0.908, -wedge_inland, 6 * RISE + 0.002), (-0.78, -wedge_sea, old_roof(wedge_inland) - 0.005))]
    report["mouthWedgeCut"].append(splice(cutter, boxes, "of the wedge over the treads", tolerant))

    # 2. The low lid stays over the passage and the first flight only. The rain spout goes.
    soffit = objects["core_arrival_B_continuous_soffit"]
    apply_boolean(soffit, web_object("soffit trim", lambda bm: box(bm, (-2.4, -1.0, HALL_SEA_ROCK - CLEAR), (2.4, 15.0, 40.0)), soffit.data.materials[0], scene), "DIFFERENCE")
    discard(objects["core_entry_leaf_outlet__dark bronze"])

    # 3. The west wall leaves the hall, then rises beside the gate and the court.
    west = objects["core_arrival_B_west_wall"]
    stone = west.data.materials[0]
    apply_boolean(west, web_object("west wall gap", lambda bm: box(bm, (-1.80, -1.0, HALL_SEA_ROCK), (-1.50, 12.0, HALL_INLAND_ROCK)), stone, scene), "DIFFERENCE")
    rise = [
        (23.042, old_roof(23.042) - 0.02),
        (24.50, old_roof(24.50) - 0.02),
        (25.90, old_roof(25.90) - 0.02),
        (COURT_END, old_roof(COURT_END) - 0.02),
        (COURT_END, COURT_TOP),
        (COURT_SEA + CLEAR, COURT_TOP),
        (COURT_SEA + CLEAR, gate_roof(COURT_SEA + CLEAR) - 0.001),
        (24.50, gate_roof(24.50) - 0.001),
        (23.042, gate_roof(23.042) - 0.001),
    ]
    apply_boolean(west, web_object("west rise", lambda bm: prism(bm, rise, WALL_W_OUT, WALL_W_IN), stone, scene), "UNION")
    cap = [
        (COURT_SEA + CLEAR, old_roof(COURT_SEA + CLEAR) + 0.002),
        (25.90, old_roof(25.90) + 0.002),
        (COURT_END, old_roof(COURT_END) + 0.002),
        (COURT_END, COURT_TOP),
        (COURT_SEA + CLEAR, COURT_TOP),
    ]
    apply_boolean(west, web_object("west cap", lambda bm: prism(bm, cap, -1.778, -1.695), stone, scene), "UNION")

    # 4. The east wall rises to the hall's ceiling, which is sampled where the wall will meet it.
    east = objects["core_arrival_B_east_wall"]
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    start, stop = 16.362, GATE_SEA + CLEAR
    count = math.ceil((stop - start) / 0.02)
    raw = []
    for i in range(count + 1):
        z = start + (stop - start) * i / count
        heights = []
        for x in (1.347, 1.40, 1.453):
            y, owner = cast_up(scene, depsgraph, x, old_roof(z) + 0.003, z, far=6.0)
            if y is None:
                raise RuntimeError(f"no ceiling over the east wall at z {z:.3f}, x {x}")
            heights.append(y)
        raw.append((z, min(heights)))
    ceiling = [(z, min(raw[j][1] for j in range(max(0, i - 1), min(len(raw), i + 2))) - CLEAR) for i, (z, _) in enumerate(raw)]
    ceiling = simplify(ceiling)
    report["eastCeiling"] = [(round(z, 4), round(y, 4)) for z, y in ceiling]
    print(f"STAIRHALL east wall meets the ceiling in {len(ceiling)} points: lowest {min(y for _, y in ceiling):.3f}, highest {max(y for _, y in ceiling):.3f}")
    east_rise = [(16.362, old_roof(16.362) - 0.02)]
    east_rise += [(z, old_roof(z) - 0.02) for z in (18.62, 20.02, 24.50, 25.90, COURT_END)]
    east_rise += [
        (COURT_END, COURT_TOP),
        (COURT_SEA + CLEAR, COURT_TOP),
        (COURT_SEA + CLEAR, gate_roof(COURT_SEA + CLEAR) - 0.001),
        (24.50, gate_roof(24.50) - 0.001),
        (GATE_SEA + CLEAR, gate_roof(GATE_SEA + CLEAR) - 0.001),
    ]
    east_rise += list(reversed(ceiling))
    apply_boolean(east, web_object("east rise", lambda bm: prism(bm, east_rise, WALL_E_IN, WALL_E_OUT), stone, scene), "UNION")
    apply_boolean(east, web_object("east cap", lambda bm: prism(bm, cap, 1.445, 1.528), stone, scene), "UNION")

    # 5. The slot of sky over the beds, the bay over the landing and the two wider shafts.
    report["slot"] = open_slot(scene, splice)

    # 6. Grass and seed heads that reach into the stair's walls.
    report["planting"] = {}
    for name in ("core_entry_landscape_grass", "core_entry_landscape_grass_light", "core_entry_landscape_seedheads"):
        removed, _ = delete_islands(objects[name], lambda lo, hi: hi[0] >= -1.80 and lo[0] <= 1.55 and hi[2] >= 24.4 and lo[2] <= 31.9)
        report["planting"][name] = len(removed)
    print(f"STAIRHALL grass islands removed: {report['planting']}")

    # 7. The guard around the old hole in Private living.
    volume = ((-2.1, 2.55, 14.4), (2.1, 3.62, 15.65))

    def inside(lo, hi):
        return all(volume[0][i] <= lo[i] and hi[i] <= volume[1][i] for i in range(3))

    brass = objects["core_arrival_living__brushed brass"]
    bm = bmesh.new()
    bm.from_mesh(brass.data)
    groups = [web_bounds(brass, group) for group in islands(bm)]
    bm.free()
    if len(groups) != 49 or not all(inside(lo, hi) for lo, hi in groups):
        raise RuntimeError(f"the brass guard is not the 49 balusters expected: {len(groups)} islands")
    discard(brass)
    removed, kept = delete_islands(objects["core_arrival_living__honey ash"], inside)
    if len(kept) != 3 or not any(lo[1] >= 5.49 for lo, _ in kept) or sum(hi[1] < 2.7 for _, hi in kept) != 2:
        raise RuntimeError(f"the valance and the two skirtings did not survive: {kept}")
    report["livingGuard"] = {"brassIslands": len(groups), "ashIslandsRemoved": len(removed), "ashIslandsKept": len(kept)}

    bpy.context.view_layer.update()
    after = {name: (triangles_of(objects[name]) if objects.get(name) else 0) for name in touched}
    removed_occluders = sum(count - (triangles_of(objects[name]) if objects.get(name) else 0) for name, count in occluders_before.items())
    report["trianglesChanged"] = {name: after[name] - before[name][0] for name in touched}
    for name, count in occluders_before.items():
        now = triangles_of(objects[name]) if objects.get(name) else 0
        if now != count and name not in touched:
            report["trianglesChanged"][name] = now - count
    report["occluderTrianglesRemoved"] = removed_occluders
    return report


# ---------------------------------------------------------------------------------------------
# The slot of sky (December 7). The daylight study of December 6 found the hall nearly black: its
# three skylights are 0.92 m discs at the top of 2.2 m shafts, so a tread sees 0 to 2% of the sky
# through them, and the light well along the west wall was capped by the garden pavilion's
# concrete roof (the October hall's old entrance), so the beds saw none. This opens the west strip
# to the sky as one slot over the beds, opens the first skylight into it as a round bay over the
# landing (the well the maple stands in), and widens the other two skylights over the treads.

SLOT_W, SLOT_E = -3.398, -1.95  # the west rock face of the hall, and the slot's east lip over the beds
SLOT_SEA_Z, SLOT_INLAND_Z = 16.402, 22.998  # inside the seaward and inland liners of the hall
# The sun scoop: the slot's sunward face (the one the winter sun strikes, toward the treads) is cut
# back as a slope from under the kerb to the hall ceiling, so the sunlit sandstone faces down into
# the hall. Measured in Cycles at the solstice noon it lifts the landing from 0.176 to 0.22 of the
# court and the darkest tenth of the landing by 70%. It stops 8 cm short of the second shaft's collar.
SCOOP_TOP, SCOOP_BOTTOM_X, SCOOP_BOTTOM_Y = 7.60, -1.20, 5.95
LOBE = (-1.40, 18.60, 0.62)  # the first skylight's centre, opened into the slot at a larger radius
SKYLIGHTS = ((-0.50, 19.70), (0.40, 20.80))  # the other two, on the same diagonal as before
SKY_IN, SKY_OUT, SKY_CUT, SKY_GLASS = 0.58, 0.62, 0.622, 0.60
RIM_TOP = 8.621  # the level of the court's kerb, so the two openings in the garden read as one family
RIM_EAST = 0.08
# The east kerb stands 15 mm back from the slot's lip and the bay's cut. Closer than that, Draco's
# quantisation in the delivered shell lays the kerb's inner face on the rock's face below it and they flicker.
RIM_SET = 0.015
LIGHT_ONE_MOVE = (0.60, 0.0, -0.90)  # the second brass ceiling light leaves the widened third shaft
PAVILION = (
    "core_finish_pavilion_roof__",
    "core_finish_pavilion_planted_roof__",
    "core_finish_pavilion_rock_shoulder_",
)
COURT_WHOLE = ("core_arrival_court__honey ash", "core_arrival_court__estate warm opal diffuser", "core_arrival_court__facade low-iron glass")


def lobe_reach(x, radius):
    """Half the chord of a circle about the lobe's centre where it crosses the line x."""
    cx, cz, _ = LOBE
    return math.sqrt(max(0.0, radius * radius - (x - cx) ** 2))


def arc(cx, cz, radius, x_line, half, steps=28):
    """The circle about (cx, cz) east of the line x_line, from its seaward crossing to its inland one."""
    a0, a1 = math.atan2(-half, x_line - cx), math.atan2(half, x_line - cx)
    if a1 < a0:
        a1 += math.tau
    return [(cx + radius * math.cos(a0 + (a1 - a0) * k / steps), cz + radius * math.sin(a0 + (a1 - a0) * k / steps)) for k in range(steps + 1)]


def east_edge(x_line, radius, z0, z1):
    """The slot's east edge from z0 to z1 at x_line, bulging round the lobe at the given radius."""
    cx, cz, _ = LOBE
    half = lobe_reach(x_line, radius)
    points = [(x_line, z0), (x_line, cz - half)]
    points += arc(cx, cz, radius, x_line, half)[1:-1]
    points += [(x_line, cz + half), (x_line, z1)]
    return points


def slot_outline():
    """The slot in plan, (x, z), counter-clockwise seen from above."""
    east = east_edge(SLOT_E, LOBE[2], SLOT_SEA_Z, SLOT_INLAND_Z)
    return [(SLOT_W, SLOT_SEA_Z)] + east + [(SLOT_W, SLOT_INLAND_Z)]


def prism_y(bm, outline, y0, y1):
    """A closed solid: a plan outline of (x, z) points between heights y0 and y1."""
    low = [bm.verts.new((x, y0, z)) for x, z in outline]
    high = [bm.verts.new((x, y1, z)) for x, z in outline]
    faces = [bm.faces.new(low), bm.faces.new(list(reversed(high)))]
    count = len(outline)
    for i in range(count):
        j = (i + 1) % count
        faces.append(bm.faces.new((low[j], low[i], high[i], high[j])))
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def cylinder_y(bm, cx, cz, radius, y0, y1, segments=40, inner=None):
    """An upright cylinder, or with inner a tube, about (cx, cz)."""
    def ring(r, y):
        return [bm.verts.new((cx + r * math.cos(math.tau * k / segments), y, cz + r * math.sin(math.tau * k / segments))) for k in range(segments)]

    outer_low, outer_high = ring(radius, y0), ring(radius, y1)
    faces = []
    for k in range(segments):
        j = (k + 1) % segments
        faces.append(bm.faces.new((outer_low[k], outer_low[j], outer_high[j], outer_high[k])))
    if inner is None:
        faces += [bm.faces.new(outer_low), bm.faces.new(list(reversed(outer_high)))]
    else:
        inner_low, inner_high = ring(inner, y0), ring(inner, y1)
        for k in range(segments):
            j = (k + 1) % segments
            faces.append(bm.faces.new((inner_low[j], inner_low[k], inner_high[k], inner_high[j])))
            faces.append(bm.faces.new((outer_low[j], outer_low[k], inner_low[k], inner_low[j])))
            faces.append(bm.faces.new((outer_high[k], outer_high[j], inner_high[j], inner_high[k])))
    for face in faces:
        face.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def ground_at(scene, depsgraph, x, z, ignore=()):
    """The garden's surface: the first solid hit straight down from above, skipping plants."""
    origin = native((x, 14.0, z))
    for _ in range(12):
        hit, location, _, _, ob, _ = scene.ray_cast(depsgraph, origin, Vector((0, 0, -1)), distance=10.0)
        if not hit:
            return None
        if ob.name.startswith(("core_flora_",) + tuple(ignore)) or ob.get("noOcclusion") or ob.get("walk") == "through":
            origin = location + Vector((0, 0, -0.002))
            continue
        return location.z
    return None


def scoop(bm):
    """The sun scoop's cutter: a wedge along the slot from its sunward edge down to the hall ceiling."""
    profile = [(SLOT_E - 0.002, 5.80), (SCOOP_BOTTOM_X, 5.80), (SCOOP_BOTTOM_X, SCOOP_BOTTOM_Y), (SLOT_E - 0.002, SCOOP_TOP)]
    prism(bm, profile, SLOT_SEA_Z, SLOT_INLAND_Z, along="z")


def open_slot(scene, splice):
    """Take off the pavilion over the old well, cut the slot and the three shafts, clear the plants."""
    objects = bpy.data.objects
    report = {"removedObjects": [], "removedIslands": {}}

    def remove(ob):
        report["removedObjects"].append(ob.name)
        discard(ob)

    # The pavilion: roof, planted roof (soil and succulents) and the three rock shoulders that buried its walls.
    found = [ob for ob in list(objects) if ob.name.startswith(PAVILION)]
    if len(found) != 6:
        raise RuntimeError(f"expected the pavilion's roof, two-material planted roof and three shoulders, found {[ob.name for ob in found]}")
    for name in COURT_WHOLE:
        if objects.get(name) is None:
            raise RuntimeError(f"the house file lacks {name}")
    for ob in found + [objects[name] for name in COURT_WHOLE]:
        remove(ob)

    def inside_box(lo_box, hi_box):
        return lambda lo, hi: all(lo_box[i] <= lo[i] and hi[i] <= hi_box[i] for i in range(3))

    def islands_out(name, test, expected):
        removed, _ = delete_islands(objects[name], test)
        if len(removed) != expected:
            raise RuntimeError(f"{name}: expected {expected} islands to go, found {removed}")
        report["removedIslands"][name] = [[[round(v, 3) for v in lo], [round(v, 3) for v in hi]] for lo, hi in removed]

    # The pavilion's three walls (west, east, sea), the slab over the well's inland end, the first
    # skylight's collar (opened into the slot) and the other two collars (rebuilt wider).
    islands_out("core_arrival_court__golden coastal sandstone", inside_box((-3.60, 7.5, 17.42), (-1.98, 10.62, 23.12)), 3)
    islands_out("core_arrival_court__warm cut stone", inside_box((-3.41, 5.9, 18.0), (0.95, 8.31, 23.12)), 4)
    # The old well's east liner stands inside the slot.
    islands_out("core_arrival_hall__golden coastal sandstone", inside_box((-2.21, 5.99, 17.67), (-2.11, 7.61, 23.09)), 1)

    # Daisies and other low flora inside the rim or over the widened skylights.
    def doomed_flora(lo, hi):
        x, z = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
        if -3.62 <= x <= SLOT_E + RIM_EAST + 0.04 and SLOT_SEA_Z - 0.12 <= z <= SLOT_INLAND_Z + 0.12:
            return True
        if math.hypot(x - LOBE[0], z - LOBE[1]) <= LOBE[2] + RIM_EAST + 0.06:
            return True
        return any(math.hypot(x - cx, z - cz) <= SKY_OUT + 0.06 for cx, cz in SKYLIGHTS)

    flora = {}
    for ob in [ob for ob in objects if ob.type == "MESH" and ob.name.startswith("core_flora_")]:
        corners = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
        xs, zs = [c.x for c in corners], [-c.y for c in corners]
        if max(xs) < -3.7 or min(xs) > 1.2 or max(zs) < 16.2 or min(zs) > 23.2:
            continue
        removed, _ = delete_islands(ob, doomed_flora)
        if removed:
            flora[ob.name] = len(removed)
    report["flora"] = flora
    print(f"STAIRHALL flora islands cleared from the rim and the shafts: {flora}")

    # The old hall's high seaward ceiling is a separate slab; the slot passes through it.
    bpy.context.view_layer.update()
    slab = objects["core_arrival_hall__golden coastal sandstone"]
    from coastal_shell import boolean_preserving_islands

    tool = web_object("slot through the old slab", lambda bm: prism_y(bm, slot_outline(), 5.5, 8.2), slab.data.materials[0], scene)
    report["oldSlab"] = boolean_preserving_islands(slab, tool, "DIFFERENCE")
    discard(tool)
    tidy(slab)
    tool = web_object("scoop through the old slab", scoop, slab.data.materials[0], scene)
    report["oldSlabScoop"] = boolean_preserving_islands(slab, tool, "DIFFERENCE")
    discard(tool)
    tidy(slab)

    # The rock: the slot with its bay, and the two wider shafts.
    cutter = web_object("Arrival C slot", lambda bm: prism_y(bm, slot_outline(), 5.5, 12.5), objects["core__golden coastal sandstone"].data.materials[0], scene)
    east = SLOT_E + 0.0
    boxes = [((SLOT_W, -SLOT_INLAND_Z, 5.5), (LOBE[0] + LOBE[2], -SLOT_SEA_Z, 12.5))]
    report["slotCut"] = splice(cutter, boxes, "of the slot of sky")

    def shafts(bm):
        for cx, cz in SKYLIGHTS:
            cylinder_y(bm, cx, cz, SKY_CUT, 5.5, 10.0, segments=40)

    cutter = web_object("Arrival C scoop", scoop, objects["core__golden coastal sandstone"].data.materials[0], scene)
    boxes = [((SLOT_E - 0.01, -SLOT_INLAND_Z, 5.80), (SCOOP_BOTTOM_X + 0.01, -SLOT_SEA_Z, SCOOP_TOP + 0.01))]
    report["scoopCut"] = splice(cutter, boxes, "of the sun scoop")

    cutter = web_object("Arrival C shafts", shafts, objects["core__golden coastal sandstone"].data.materials[0], scene)
    boxes = [((cx - SKY_CUT, -(cz + SKY_CUT), 5.5), (cx + SKY_CUT, -(cz - SKY_CUT), 10.0)) for cx, cz in SKYLIGHTS]
    report["shaftCut"] = splice(cutter, boxes, "of the two wider skylight shafts")

    # The second brass ceiling light hung inside the third shaft's new footprint: move it inland.
    moved = []
    for ob in objects:
        if ob.name.startswith("core_finish_hall_daylight_1__"):
            ob.location += Vector((LIGHT_ONE_MOVE[0], -LIGHT_ONE_MOVE[2], LIGHT_ONE_MOVE[1]))
            moved.append(ob.name)
    if len(moved) != 2:
        raise RuntimeError(f"expected the brass ceiling light's two parts, moved {moved}")
    report["movedLight"] = moved
    bpy.context.view_layer.update()
    return report


def build_rim(parts, scene):
    """A level stone kerb round the slot at the court's kerb height, the court's bronze guard on it,
    and the two skylights' new collars and glass."""
    stone = parts.of("dressed")
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    # Measure the garden under the kerb line before anything new stands on it.
    samples = []
    for x, z in [(-3.50, 16.30 + 0.4 * k) for k in range(18)] + [(SLOT_E + 0.04, 16.30 + 0.4 * k) for k in range(18)] + [(-3.0 + 0.4 * k, 16.35) for k in range(3)] + [(-3.0 + 0.4 * k, 23.05) for k in range(3)]:
        y = ground_at(scene, depsgraph, x, z)
        if y is not None:
            samples.append((round(x, 2), round(z, 2), round(y, 3)))
    low = min(y for _, _, y in samples)
    high = max(y for _, _, y in samples)
    print(f"STAIRHALL the garden under the slot's kerb lies between {low:.3f} and {high:.3f}; the kerb's top is {RIM_TOP}")
    # West: wide enough to cover the footprint of the pavilion's west wall; it stands on the old liner.
    box(stone, (-3.600, 7.70, SLOT_SEA_Z - 0.102), (-3.400, RIM_TOP, SLOT_INLAND_Z + 0.100))
    # Sea and inland ends, between the two sides; the inland end stops 2 mm short of the path.
    box(stone, (-3.398, 7.70, SLOT_SEA_Z - 0.102), (SLOT_E - 0.002, RIM_TOP, SLOT_SEA_Z + 0.002))
    box(stone, (-3.398, 8.02, SLOT_INLAND_Z - 0.002), (SLOT_E - 0.002, RIM_TOP, SLOT_INLAND_Z + 0.100))
    # East: a narrow kerb that follows the bay round.
    inner = east_edge(SLOT_E + RIM_SET, LOBE[2] + RIM_SET, SLOT_SEA_Z - 0.102, SLOT_INLAND_Z + 0.100)
    outer = east_edge(SLOT_E + RIM_SET + RIM_EAST, LOBE[2] + RIM_SET + RIM_EAST, SLOT_SEA_Z - 0.102, SLOT_INLAND_Z + 0.100)
    prism_y(stone, inner + list(reversed(outer)), 7.70, RIM_TOP)

    # The court's guard: 45 by 12 mm flat bar on 12 by 40 mm posts, two 6 mm rods, 1 m over the kerb.
    bm = parts.of("bronze", tag="guard")
    base, top = RIM_TOP + CLEAR, RIM_TOP + 1.00
    east_line = east_edge(SLOT_E + RIM_SET + RIM_EAST / 2, LOBE[2] + RIM_SET + RIM_EAST / 2, SLOT_SEA_Z - 0.05, SLOT_INLAND_Z + 0.049)
    loop = [(-3.50, SLOT_SEA_Z - 0.05)] + east_line + [(-3.50, SLOT_INLAND_Z + 0.049)]
    segments = list(zip(loop, loop[1:] + loop[:1]))
    for (x0, z0), (x1, z1) in segments:
        length = math.hypot(x1 - x0, z1 - z0)
        if length < 1e-6:
            continue
        ux, uz = (x1 - x0) / length, (z1 - z0) / length
        flat_bar(bm, (x0 - ux * 0.0225, z0 - uz * 0.0225), (x1 + ux * 0.0225, z1 + uz * 0.0225), 0.045, top - 0.012, top)
        for height in (0.36, 0.68):
            tube(bm, (x0, base + height, z0), (x1, base + height, z1), 0.006, segments=4, caps=False)
    # Posts at every corner sharper than 25 degrees, and between them no more than 1.1 m apart.
    corners = []
    for i, point in enumerate(loop):
        a, b = loop[i - 1], loop[(i + 1) % len(loop)]
        u = Vector((point[0] - a[0], point[1] - a[1])).normalized()
        v = Vector((b[0] - point[0], b[1] - point[1])).normalized()
        if u.dot(v) < math.cos(math.radians(25)):
            corners.append(i)
    posts = []
    for k, i in enumerate(corners):
        j = corners[(k + 1) % len(corners)]
        run = loop[i : j + 1] if j > i else loop[i:] + loop[: j + 1]
        lengths = [math.dist(p, q) for p, q in zip(run, run[1:])]
        total = sum(lengths)
        count = max(1, math.ceil(total / 1.1))
        for n in range(count):
            distance = total * n / count
            for p, q, step in zip(run, run[1:], lengths):
                if distance <= step + 1e-9:
                    t = distance / step if step else 0.0
                    posts.append(((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t), Vector((q[0] - p[0], q[1] - p[1])).normalized()))
                    break
                distance -= step
    for (x, z), u in posts:
        flat_bar(bm, (x - u.x * 0.02, z - u.y * 0.02), (x + u.x * 0.02, z + u.y * 0.02), 0.012, base, top - 0.012)
    print(f"STAIRHALL slot guard: {len(posts)} posts on a loop of {len(loop)} points")

    # The two wider skylights: a stone collar from just under the ceiling to 4 cm over the garden,
    # glass resting on it.
    glass = parts.of("skyglass")
    collars = []
    for cx, cz in SKYLIGHTS:
        ground = [ground_at(scene, depsgraph, cx + (SKY_OUT + 0.08) * math.cos(math.tau * k / 16), cz + (SKY_OUT + 0.08) * math.sin(math.tau * k / 16)) for k in range(16)]
        ground = [y for y in ground if y is not None]
        crown = max(ground) + 0.04
        cylinder_y(stone, cx, cz, SKY_OUT, 5.96, crown, segments=40, inner=SKY_IN)
        cylinder_y(glass, cx, cz, SKY_GLASS, crown + CLEAR, crown + CLEAR + 0.02, segments=40)
        collars.append({"centre": [cx, cz], "crown": round(crown, 3), "groundLow": round(min(ground), 3)})
    print(f"STAIRHALL skylights: {collars}")
    return {"kerbGround": [round(low, 3), round(high, 3)], "skylights": collars}


def flat_bar(bm, a, b, width, y0, y1):
    """A rectangular bar in plan from a to b (x, z), width across, between heights y0 and y1."""
    ax, az = a
    bx, bz = b
    length = math.hypot(bx - ax, bz - az)
    ux, uz = (bx - ax) / length, (bz - az) / length
    nx, nz = -uz * width / 2, ux * width / 2
    outline = [(ax + nx, az + nz), (bx + nx, bz + nz), (bx - nx, bz - nz), (ax - nx, az - nz)]
    # counter-clockwise from above
    area = sum(outline[i][0] * outline[(i + 1) % 4][1] - outline[(i + 1) % 4][0] * outline[i][1] for i in range(4))
    if area < 0:
        outline.reverse()
    prism_y(bm, outline, y0, y1)


# ---------------------------------------------------------------------------------------------
# The stair.


def fillet(points, radius=0.06, steps=4):
    """Round each kink of a (z, y) path so the rail bends instead of pinching."""
    out = [tuple(points[0])]
    for i in range(1, len(points) - 1):
        a, p, b = Vector(points[i - 1]), Vector(points[i]), Vector(points[i + 1])
        into, out_of = p - a, b - p
        if into.length < 1e-6 or out_of.length < 1e-6 or into.normalized().dot(out_of.normalized()) > 0.99995:
            out.append(tuple(p))
            continue
        r = min(radius, into.length * 0.45, out_of.length * 0.45)
        s, e = p - into.normalized() * r, p + out_of.normalized() * r
        for k in range(steps + 1):
            t = k / steps
            q = s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t
            out.append((q.x, q.y))
    out.append(tuple(points[-1]))
    return out


def along(path, distance):
    """The point and the slope (dy/dz) at a distance along a (z, y) path."""
    for a, b in zip(path, path[1:]):
        step = math.dist(a, b)
        if distance <= step or b is path[-1]:
            t = min(1.0, distance / step) if step else 0.0
            slope = (b[1] - a[1]) / (b[0] - a[0]) if abs(b[0] - a[0]) > 1e-9 else 0.0
            return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), slope
        distance -= step
    return path[-1], 0.0


def path_length(path):
    return sum(math.dist(a, b) for a, b in zip(path, path[1:]))


def offset_end(path, end, offset):
    """Where a sweep with this offset ends, in the web frame (as sweep() places it)."""
    i = 0 if end == 0 else len(path) - 1
    prev, following = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
    tangent = Vector((following[0] - prev[0], following[1] - prev[1])).normalized()
    normal = Vector((-tangent.y, tangent.x))
    if normal.y < 0:
        normal = -normal
    centre = Vector(path[i]) + normal * offset
    return (RAIL_X, round(centre.y, 4), round(centre.x, 4))


def rail_paths():
    h = RAIL_ABOVE_PITCH
    upper = [(27.7383, 7.62695), (25.90, pitch(25.90) + h), (24.50, pitch(24.50) + h), (20.02, pitch(20.02) + h), (20.005, pitch(20.02) + h)]
    # The pivot leaf turns inland about (1.295, z 11.426) and reaches 2.194 m: the rail ends 5 cm and
    # more beyond the whole sweep (11.426 + 2.194 + 0.05 = 13.670).
    lower = [(18.755, pitch(18.62) + h), (18.62, pitch(18.62) + h), (14.42, h), (14.14, RAIL_ABOVE_FLOOR), (RAIL_DOOR_END, RAIL_ABOVE_FLOOR)]
    return fillet(upper), fillet(lower)


RAIL_DOOR_END = 13.69
WEDGE_WEST = -1.528
GUARD_INLAND = 27.56


def build_stair(parts, scene=None):
    sand, stone = parts.of("sandstone"), parts.of("dressed")
    # The seaward liner hides the cut of an older stair in the hall's end wall and frames the passage.
    prism(sand, [(-3.398, 0.002), (WALL_W_IN, 0.002), (WALL_W_IN, 3.391), (1.343, 3.391), (1.343, 6.036), (-3.398, 6.036)], HALL_SEA_ROCK + CLEAR, HALL_SEA, along="z")
    box(sand, (WELL_E + CLEAR, 0.002, HALL_INLAND + CLEAR), (WALL_W_IN, HALL_CEILING - 0.004, HALL_INLAND_ROCK - CLEAR))

    # The gate: a lid 2.6 m over the pitch line, the beam under the path, a cheek over the hall.
    lid = [(GATE_SEA + CLEAR, gate_roof(GATE_SEA + CLEAR)), (24.50, gate_roof(24.50)), (COURT_SEA, gate_roof(COURT_SEA))]
    prism(stone, lid + [(z, y + 0.10) for z, y in reversed(lid)], WALL_W_OUT, WALL_E_OUT)
    box(stone, (-1.778, gate_roof(24.5) + 0.102, BRIDGE_SEA + CLEAR), (1.528, COURT_TOP, COURT_SEA))
    prism(stone, [(GATE_SEA + CLEAR, 6.042), (23.038, 6.042), (23.038, gate_roof(23.038) - 0.001), (GATE_SEA + CLEAR, gate_roof(GATE_SEA + CLEAR) - 0.001)], -1.773, WALL_W_IN)

    # Six beds. A stone body, a kerb along the rill, a cross rim at each step and gravel inside.
    z_first, z_last = HALL_SEA + CLEAR, HALL_INLAND - CLEAR
    spans = [(max(z0, z_first), min(z1, z_last), top) for z0, z1, top in BEDS]
    body = [(z_first, 0.002)]
    for z0, z1, top in spans:
        body += [(z0, top - 0.07), (z1, top - 0.07)]
    body.append((z_last, 0.002))
    prism(stone, body, HALL_W + CLEAR, KERB_W - CLEAR)
    # One kerb beside the rill, its top parallel to the stair's pitch line: a calm line at the
    # walker's side, the beds stepping down behind it.
    kerb = [(z_first, 0.002)] + [(z, pitch(z) + KERB_ABOVE) for z in (z_first, 18.62, 20.02, z_last)] + [(z_last, 0.002)]
    prism(stone, kerb, KERB_W, RILL_OUT - CLEAR)
    gravel = parts.of("gravel")
    for k, (z0, z1, top) in enumerate(spans):
        start = z0
        if k:
            box(stone, (HALL_W + CLEAR, top - 0.07 + CLEAR, z0), (KERB_W - CLEAR, top, z0 + 0.085))
            start = z0 + 0.085 + CLEAR
        box(gravel, (HALL_W + CLEAR, top - 0.07 + CLEAR, start), (KERB_W - CLEAR, top - 0.015, z1 - (CLEAR if k < len(spans) - 1 else 0.0)))

    # One oak rail down the whole stair on the east wall, on brackets, with a light line under it.
    rail, light = parts.of("cedar", tag="rail"), parts.of("glow", tag="rail_light")
    ends = []
    for path in rail_paths():
        sweep(rail, path, 0.031, 0.025, segments=10)
        sweep(light, path, 0.009, 0.0035, segments=6, offset=-0.0305)
        ends.append((offset_end(path, 0, -0.0305), offset_end(path, -1, -0.0305)))
        length = path_length(path)
        brackets = max(2, math.ceil((length - 0.24) / 1.15) + 1)
        for i in range(brackets):
            (z, y), slope = along(path, 0.12 + (length - 0.24) * i / (brackets - 1))
            box(rail, (1.279, y - 0.015, z - 0.019), (WALL_E_IN - CLEAR, y + 0.015, z + 0.019), shear=slope)
    for (a, b), label in zip(ends, ("upper", "lower")):
        print(f"STAIRHALL rail light {label} run: from {a} to {b}")

    build_guard(parts, scene)
    rim = build_rim(parts, scene)
    return ends, rim


def build_guard(parts, scene):
    """A slender bronze guard on the court's kerbs and on the beam under the path."""
    bm = parts.of("bronze", tag="guard")
    top, base = COURT_TOP + 1.00, COURT_TOP + CLEAR
    inland = GUARD_INLAND
    if scene is not None:
        # The porch's glass canopy hangs over the inland end of the court: stop short of its rims.
        bpy.context.view_layer.update()
        depsgraph = bpy.context.evaluated_depsgraph_get()
        while inland > 26.0:
            clear = True
            for x in (-1.686, 1.4365):
                for dz in (0.0, 0.03):
                    y, owner = cast_up(scene, depsgraph, x, top - 0.05, inland + dz, far=0.25)
                    if y is not None:
                        clear = False
            if clear:
                break
            inland -= 0.01
        print(f"STAIRHALL court guard runs inland to z {inland:.2f}")
    runs = [((-1.686, 24.54), (-1.686, inland)), ((-1.686, 24.54), (1.4365, 24.54)), ((1.4365, 24.54), (1.4365, inland))]
    for (x0, z0), (x1, z1) in runs:
        along_x = abs(x1 - x0) > abs(z1 - z0)
        if along_x:
            box(bm, (x0 - 0.0225, top - 0.012, z0 - 0.0225), (x1 + 0.0225, top, z0 + 0.0225), bevel=0.002)
        else:
            box(bm, (x0 - 0.0225, top - 0.012, z0 - 0.0225), (x0 + 0.0225, top, z1 + 0.0225), bevel=0.002)
        for height in (0.36, 0.68):
            tube(bm, (x0 - (0.02 if along_x else 0), base + height, z0 - (0 if along_x else 0.02)), (x1 + (0.02 if along_x else 0), base + height, z1 + (0 if along_x else 0.02)), 0.006, segments=4)
        length = math.hypot(x1 - x0, z1 - z0)
        posts = math.ceil(length / 1.1) + 1
        for i in range(posts):
            t = i / (posts - 1)
            x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
            if along_x:
                box(bm, (x - 0.006, base, z - 0.02), (x + 0.006, top - 0.012, z + 0.02))
            else:
                box(bm, (x - 0.02, base, z - 0.006), (x + 0.02, top - 0.012, z + 0.006))


# ---------------------------------------------------------------------------------------------
# The garden in the beds.


def bed_at(z):
    for z0, z1, top in BEDS:
        if z < z1:
            return z0, z1, top
    return BEDS[-1]


def gravel_top(z):
    return bed_at(z)[2] - 0.015


def floor_at(x, z):
    z0, z1, top = bed_at(z)
    if x > RILL_OUT - CLEAR:
        return pitch(z) + 0.035  # over the rill's outer kerb
    if x > KERB_W - CLEAR:
        return pitch(z) + KERB_ABOVE + 0.003
    if z0 > HALL_SEA + 0.01 and z < z0 + 0.088:
        return top + 0.003
    return top - 0.015 + 0.003


def settle(bm, first):
    """Keep the leaves of low planting above the gravel, the rims and the kerb, and inside the room."""
    for vert in bm.verts[first:]:
        vert.co.x = min(max(vert.co.x, HALL_W + 0.014), -1.32)
        vert.co.z = min(max(vert.co.z, HALL_SEA + 0.014), HALL_INLAND - 0.014)
        vert.co.y = max(vert.co.y, floor_at(vert.co.x, vert.co.z))


def fern_clump(bm, at, rng, leaves, reach):
    """A shade fern: an inner ring of upright young fronds and an outer ring arching low over the gravel."""
    for i in range(leaves):
        inner = i % 3 == 0
        heading = math.tau * (i + rng.random() * 0.7) / leaves
        length = reach * (rng.uniform(0.55, 0.75) if inner else rng.uniform(0.82, 1.08))
        frond(
            bm,
            Vector(at) + Vector((math.cos(heading), 0, math.sin(heading))) * 0.025,
            heading,
            length,
            length * rng.uniform(0.24, 0.30),
            rng.uniform(62, 76) if inner else rng.uniform(38, 56),
            rng.uniform(40, 62) if inner else rng.uniform(62, 92),
            fold=0.22,
            stations=7,
        )


def tree_allowed(p):
    """Inside the hall, under its ceiling; inside the slot the maple may rise into the garden's light."""
    if not (-3.20 <= p.x <= -1.2 and HALL_SEA + 0.1 <= p.z <= HALL_INLAND - 0.1):
        return False
    in_slot = SLOT_W + 0.15 <= p.x <= SLOT_E - 0.12 and SLOT_SEA_Z + 0.15 <= p.z <= SLOT_INLAND_Z - 0.15
    return p.y <= (9.2 if in_slot else 5.74)


MAPLE_FOOT = (-2.85, 19.30)
# (x, z) of each bed light and the point it is aimed at (x, y, z): on the step rims of the second and
# fifth beds against the west wall, and on the landing's bed in front of the maple.
BED_LIGHTS = (
    ((-3.30, 17.542), (-3.40, 6.2, 17.9)),
    ((-2.42, 19.02), (-2.85, 6.4, 19.3)),
    ((-3.30, 21.182), (-3.40, 7.4, 21.6)),
)
# A taller tree now that it stands in the slot: its crown lifts to the garden's level and shows over the rim.
MAPLE_LIMBS = ((-0.28, 0.95, 4.8), (0.22, 0.45, 5.6), (0.12, -0.85, 4.5), (-0.22, -0.2, 6.0), (1.25, -0.25, 2.25), (0.95, 0.85, 1.7))
MAPLE_LEAF = (
    (0, 0),
    (-0.49, 0.18),
    (-0.22, 0.29),
    (-0.71, 0.64),
    (-0.26, 0.43),
    (-0.36, 0.90),
    (-0.13, 0.57),
    (0, 1.05),
    (0.13, 0.57),
    (0.36, 0.90),
    (0.26, 0.43),
    (0.71, 0.64),
    (0.22, 0.29),
    (0.49, 0.18),
)  # the palmate outline of coastal_bath_roji.maple, (across, along)


def build_maple(parts, rng, scene):
    bark, green, copper = parts.of("bark", tag="plants"), parts.of("leaf", tag="plants"), parts.of("leaf_tip", tag="plants")
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()

    def clear_to(a, b):
        """Shorten a segment so it stops 3 cm short of anything already standing in the house."""
        origin, ray = native(a), native(b) - native(a)
        length = ray.length
        hit, location, _, _, ob, _ = scene.ray_cast(depsgraph, origin, ray.normalized(), distance=length + 0.03)
        if hit:
            return a + (b - a) * max(0.0, ((location - origin).length - 0.03) / length), ob.name
        return b, None

    stats = {"limbs": 0, "twigs": 0, "sprigs": 0, "leaves": 0, "shortened": 0, "rejected": 0}

    def reach(a, b):
        """The far end of a branch from a toward b, short of anything in the house and inside the room."""
        b, hit = clear_to(a, b)
        if hit:
            stats["shortened"] += 1
        for _ in range(3):
            if tree_allowed(b):
                break
            b = a.lerp(b, 0.6)
        return b if tree_allowed(b) and (b - a).length > 0.06 else None

    def leaves(a, b, heading, count, n, j):
        for k in range(count):
            root = a.lerp(b, 0.16 + 0.82 * k / max(1, count - 1))
            angle = heading + (1 if k % 2 else -1) * rng.uniform(0.71, 1.46)
            # Maple leaves hold almost level in tiers, drooping a little toward their tips.
            axis = Vector((math.cos(angle), rng.uniform(-0.30, 0.02), math.sin(angle))).normalized()
            side = Vector((-axis.z, 0.18 * math.sin(angle), axis.x)).normalized()
            size = rng.uniform(0.07, 0.115)
            base = root + axis * 0.012
            ring_points = [base + size * (axis * zz + side * w) for w, zz in MAPLE_LEAF]
            if not all(tree_allowed(p) for p in ring_points):
                stats["rejected"] += 1
                continue
            bm = copper if (j + k + n) % 7 == 0 or (k == count - 1 and rng.random() < 0.35) else green
            ridge = bm.verts.new(base + axis * size * 0.30 + Vector((0, 0.004, 0)))
            ring = [bm.verts.new(p) for p in ring_points]
            for i, vert in enumerate(ring):
                bm.faces.new((vert, ring[(i + 1) % len(ring)], ridge)).smooth = True
            stats["leaves"] += 1

    ground = gravel_top(MAPLE_FOOT[1]) + CLEAR
    foot = Vector((MAPLE_FOOT[0], ground, MAPLE_FOOT[1]))
    fork = foot + Vector((0.03, 0.54, 0.02))
    tube(bark, foot, fork, 0.056, segments=9, top_radius=0.046)
    for n, (dx, dz, h) in enumerate(MAPLE_LIMBS):
        end = foot + Vector((dx, h, dz))
        outward = Vector((dx, 0, dz)).normalized() if math.hypot(dx, dz) > 1e-6 else Vector((1, 0, 0))
        side = Vector((-outward.z, 0, outward.x))
        # A multi-stem maple is vase shaped: each limb climbs steeply first and leans out late,
        # with a slight sideways sweep so the six do not read as straight rods.
        points = [fork]
        for t in (0.2, 0.42, 0.64, 0.84, 1.0):
            rise = (h - 0.54) * (1 - (1 - t) ** 1.35)
            spread = t**1.6
            sweep_side = side * math.sin(math.pi * t) * 0.08 * (1 if n % 2 else -1)
            points.append(fork + Vector((dx * spread, rise, dz * spread)) + sweep_side)
        for i in range(1, len(points)):
            clipped, hit = clear_to(points[i - 1], points[i])
            if hit:
                stats["shortened"] += 1
                print(f"STAIRHALL maple limb {n} shortened by {hit}")
                points = points[:i] + [clipped]
                break
        if not all(tree_allowed(p) for p in points[1:]):
            raise RuntimeError(f"maple limb {n} leaves the room: {[tuple(p) for p in points]}")
        radius = 0.030 - 0.0015 * n
        radii = [radius * (1 - 0.78 * i / (len(points) - 1)) for i in range(len(points))]
        for i in range(1, len(points)):
            tube(bark, points[i - 1], points[i], radii[i - 1], segments=7 if i < 3 else 5, top_radius=radii[i], caps=i == len(points) - 1)
        stats["limbs"] += 1
        heading = math.atan2(dz, dx)
        lengths = [(b - a).length for a, b in zip(points, points[1:])]
        total = sum(lengths)

        def on_limb(t):
            distance = t * total
            for a, b, step in zip(points, points[1:], lengths):
                if distance <= step:
                    return a.lerp(b, distance / step)
                distance -= step
            return points[-1]

        for j in range(8):
            mid = on_limb(min(0.98, 0.34 + 0.09 * j + rng.uniform(-0.025, 0.025)))
            a = heading + rng.uniform(-1.8, 1.8)
            run = rng.uniform(0.26, 0.52) * (1.15 - 0.4 * j / 7)
            tip = reach(mid, mid + Vector((math.cos(a) * run, rng.uniform(0.0, 0.16), math.sin(a) * run)))
            if tip is None:
                stats["rejected"] += 1
                continue
            tube(bark, mid, tip, 0.0058, segments=4, top_radius=0.0024, caps=False)
            stats["twigs"] += 1
            leaves(mid, tip, a, 9, n, j)
            # Two sprigs off each twig fill the tier between twigs.
            for s, fraction in enumerate((0.38, 0.68)):
                start = mid.lerp(tip, fraction)
                b = a + (1 if (s + j) % 2 else -1) * rng.uniform(0.6, 1.1)
                length = run * rng.uniform(0.42, 0.62)
                end_sprig = reach(start, start + Vector((math.cos(b) * length, rng.uniform(-0.02, 0.08), math.sin(b) * length)))
                if end_sprig is None:
                    stats["rejected"] += 1
                    continue
                tube(bark, start, end_sprig, 0.0032, segments=3, top_radius=0.0018, caps=False)
                stats["sprigs"] += 1
                leaves(start, end_sprig, b, 9, n, j + s + 1)
    print(f"STAIRHALL maple: {stats}")
    return stats


def build_planting(parts, rng, scene=None):
    """A small garden on the six beds: one maple, three stone groups, moss between, ferns massed at the back."""
    scene = scene or bpy.context.scene
    build_maple(parts, rng, scene)
    rock = parts.of("rock", tag="rocks")
    # Three stone groups, each a large stone with smaller ones leaning toward it: three on the
    # first bed where the stair enters the hall, two beside the maple, two on the fifth bed.
    stones = (
        ((-2.40, 16.98), (0.30, 0.18, 0.23), 2),
        ((-2.05, 17.24), (0.14, 0.08, 0.11), 2),
        ((-2.70, 16.66), (0.16, 0.10, 0.13), 2),
        ((-2.14, 19.66), (0.23, 0.14, 0.18), 2),
        ((-1.88, 19.92), (0.11, 0.07, 0.09), 1),
        ((-2.44, 21.66), (0.27, 0.16, 0.21), 2),
        ((-2.10, 21.92), (0.13, 0.08, 0.10), 1),
    )
    for (x, z), radii, level in stones:
        blob(rock, (x, gravel_top(z) + CLEAR, z), radii, rng, wobble=0.07, sunk=0.25, subdivisions=level)
    # Ferns, massed against the west wall and thinning toward the water. Each bed's mass is one
    # species so neighbouring fronds of two objects do not cross; a few of the other stand alone.
    ferns = (
        ("fern", (-3.14, 16.66), 0.56, 11),
        ("fern", (-3.10, 17.18), 0.52, 10),
        ("fern", (-2.90, 16.94), 0.36, 9),
        ("woodfern", (-3.12, 17.86), 0.58, 11),
        ("woodfern", (-3.12, 18.36), 0.54, 11),
        ("woodfern", (-2.80, 18.12), 0.44, 9),
        ("woodfern", (-2.48, 18.40), 0.32, 8),
        ("fern", (-3.16, 18.96), 0.44, 9),
        ("fern", (-3.14, 19.86), 0.46, 10),
        ("woodfern", (-3.12, 20.40), 0.58, 11),
        ("woodfern", (-3.10, 20.90), 0.54, 11),
        ("woodfern", (-2.76, 20.64), 0.42, 9),
        ("fern", (-3.12, 21.52), 0.56, 11),
        ("fern", (-3.10, 22.02), 0.50, 10),
        ("fern", (-2.82, 21.92), 0.36, 8),
        ("woodfern", (-3.12, 22.66), 0.50, 10),
        ("woodfern", (-2.78, 22.70), 0.36, 8),
        ("woodfern", (-1.94, 16.70), 0.26, 7),
        ("fern", (-1.90, 21.40), 0.24, 7),
    )
    for role, (x, z), reach, leaves in ferns:
        bm = parts.of(role, tag="plants")
        first = len(bm.verts)
        fern_clump(bm, (x, gravel_top(z) + CLEAR, z), rng, leaves=leaves + 4, reach=reach * 1.08)
        bm.verts.ensure_lookup_table()
        settle(bm, first)
    # Moss fills between them, thick at the back and thinning toward the water, never touching a
    # stone, a fern or the maple, and a mound of one colour never crossing a mound of the other.
    # Three low lights in the beds for the evening: one under the maple, two grazing the west wall.
    for (x, z), aim in BED_LIGHTS:
        floor = (bed_at(z)[2] + CLEAR) if any(abs(z - z0) < 0.05 for z0, _, _ in BEDS[1:]) else gravel_top(z) + CLEAR
        lathe(parts.of("bronze", tag="ware"), (x, floor, z), [(0.034, 0.0), (0.036, 0.012), (0.032, 0.062), (0.026, 0.066)], segments=12)
        lathe(parts.of("glow", tag="bed_light"), (x, floor + 0.066 + CLEAR, z), [(0.022, 0.0), (0.020, 0.006)], segments=12)
    keep_out = [((x, z), max(radii[0], radii[2]) + 0.03) for (x, z), radii, _ in stones]
    keep_out += [((x, z), 0.10) for (x, z), _ in BED_LIGHTS]
    keep_out += [((x, z), reach * 0.55) for _, (x, z), reach, _ in ferns]
    keep_out.append((MAPLE_FOOT, 0.13))
    placed = []
    for index, (z0, z1, top) in enumerate(BEDS):
        inner0 = max(z0, HALL_SEA) + (0.10 if z0 > HALL_SEA else 0.02)
        inner1 = min(z1, HALL_INLAND) - 0.02
        role = "moss" if index % 2 == 0 else "moss_dark"
        for _ in range(260):
            x, z = rng.uniform(-3.32, -1.74), rng.uniform(inner0, inner1)
            if rng.random() > 1.0 - 0.72 * (x + 3.32) / 1.58:
                continue
            r = rng.uniform(0.12, 0.27) * (1.0 - 0.38 * (x + 3.32) / 1.58)
            if x - r < HALL_W + 0.02 or x + r > KERB_W - 0.02 or z - r < inner0 - 0.05 or z + r > inner1:
                continue
            if any(math.dist((x, z), centre) < reach + r for centre, reach in keep_out):
                continue
            if any(math.dist((x, z), centre) < 0.40 * (r + other) for _, centre, other in placed):
                continue
            placed.append((role, (x, z), r))
    for role, (x, z), r in placed:
        bm = parts.of(role, tag="plants")
        first = len(bm.verts)
        blob(bm, (x, gravel_top(z) + CLEAR, z), (r, r * rng.uniform(0.22, 0.32), r * rng.uniform(0.80, 1.0)), rng, wobble=0.10, dome=True)
        bm.verts.ensure_lookup_table()
        settle(bm, first)
    print(f"STAIRHALL planting: {len(stones)} stones, {len(ferns)} ferns, {len(placed)} moss mounds")


# ---------------------------------------------------------------------------------------------
# The bar in Private living.

BOARD_SHORT = 14.955  # boards over the lid stop where its top is 2 mm under them (measured: 2.5787 at z 14.956)
BATTEN_FRONT, BATTEN_BACK, BACKING_FRONT = 15.588, 15.610, 15.612


BOTTLES = {
    # (radius, height) stations of a turned bottle, base up: a wine bottle, a squat whisky bottle, a tall gin.
    "wine": [(0.030, 0.0), (0.036, 0.008), (0.036, 0.20), (0.031, 0.232), (0.0135, 0.262), (0.012, 0.300), (0.0145, 0.306)],
    "squat": [(0.040, 0.0), (0.046, 0.008), (0.046, 0.128), (0.040, 0.150), (0.016, 0.162), (0.015, 0.190), (0.019, 0.196)],
    "slim": [(0.026, 0.0), (0.031, 0.008), (0.031, 0.25), (0.026, 0.268), (0.012, 0.290), (0.011, 0.330), (0.0135, 0.336)],
}


def bottle(bm, base, scale=1.0, axis="y", kind="wine"):
    lathe(bm, base, [(r * (scale if r > 0.02 else 1.0), h * scale) for r, h in BOTTLES[kind]], segments=10, axis=axis)


def stem_glass(bm, base):
    """A wine glass: foot, stem and bowl, open at the top only in outline."""
    lathe(bm, base, [(0.034, 0.0), (0.034, 0.003), (0.006, 0.008), (0.004, 0.085), (0.020, 0.100), (0.038, 0.140), (0.036, 0.190), (0.034, 0.196)], segments=12)


def tumbler(bm, base, radius=0.034, height=0.092):
    lathe(bm, base, [(radius * 0.86, 0.0), (radius * 0.96, 0.006), (radius, height)], segments=10)


def book(parts, cloth, x0, x1, y0, y1, z0, z1, lying=False):
    """Boards and spine in cloth with the page block between, each 2 mm from the next; the spine faces the room."""
    c, p = parts.of(cloth, BAR_PREFIX, "ware"), parts.of("paper", BAR_PREFIX, "ware")
    t = 0.003
    if lying:
        box(c, (x0, y0, z0), (x1, y0 + t, z1))
        box(c, (x0, y1 - t, z0), (x1, y1, z1))
        box(c, (x0, y0 + t + CLEAR, z0), (x1, y1 - t - CLEAR, z0 + t))
        box(p, (x0 + 0.003, y0 + t + CLEAR, z0 + t + CLEAR), (x1 - 0.003, y1 - t - CLEAR, z1 - 0.003))
    else:
        box(c, (x0, y0, z0), (x0 + t, y1, z1))
        box(c, (x1 - t, y0, z0), (x1, y1, z1))
        box(c, (x0 + t + CLEAR, y0, z0), (x1 - t - CLEAR, y1, z0 + t))
        box(p, (x0 + t + CLEAR, y0 + 0.004, z0 + t + CLEAR), (x1 - t - CLEAR, y1 - 0.004, z1 - 0.003))


def build_bar(parts):
    g = BAR_PREFIX
    floor = FLOOR_TOP + CLEAR
    top_under, top = BAR_TOP - 0.040, BAR_TOP
    back = BACK_WALL - CLEAR

    # The floor over the old hole: slab at the two sides of the lid, boards on the existing module.
    slab = parts.of("slab", g)
    # The old hole is not square: its sides are a bullnose that reaches x 1.920 (east) and -2.080 (west)
    # at mid depth, and its seaward corners are filleted in plan (measured on core_reno_slab_upper).
    # Each infill follows that edge 4 mm inside it, symmetric about x -0.08.
    east = [(WALL_E_OUT + CLEAR, SLOT_SEA + CLEAR), (1.849, SLOT_SEA + CLEAR), (1.884, 14.516), (1.908, 14.551),
            (1.916, 14.593), (1.916, SLOT_INLAND - 0.004), (WALL_E_OUT + CLEAR, SLOT_INLAND - 0.004)]
    west = [(-0.16 - x, z) for x, z in east[1:-1]]
    west = [(WALL_W_OUT - CLEAR, SLOT_INLAND - 0.004)] + west[::-1] + [(WALL_W_OUT - CLEAR, SLOT_SEA + CLEAR)]
    west = west[::-1]
    for outline in (east, west):
        low = [slab.verts.new((x, SLAB_UNDER + CLEAR, z)) for x, z in outline]
        high = [slab.verts.new((x, SLAB_TOP, z)) for x, z in outline]
        faces = [slab.faces.new(low), slab.faces.new(list(reversed(high)))]
        for i in range(len(outline)):
            j = (i + 1) % len(outline)
            faces.append(slab.faces.new((low[j], low[i], high[i], high[j])))
        bmesh.ops.recalc_face_normals(slab, faces=faces)
    oak = parts.of("oak", g)
    for k in range(15):
        x0 = BOARD_FIRST + BOARD_PITCH * k
        box(oak, (x0, BOARD_UNDER, BOARD_SEA), (x0 + BOARD_WIDTH, FLOOR_TOP, BOARD_INLAND if k in (0, 14) else BOARD_SHORT))

    # The carcass in honey ash: end panels, two dividers clear of the lid, a recessed plinth.
    ash = parts.of("ash", g)
    west_in, east_in = BAR_W + 0.022, BAR_E - 0.022
    box(ash, (BAR_W, floor, BAR_FRONT), (west_in, top_under - CLEAR, back - CLEAR), bevel=0.002)
    box(ash, (east_in, floor, BAR_FRONT), (BAR_E, top_under - CLEAR, back - CLEAR), bevel=0.002)
    for x0, x1 in ((-1.727, -1.707), (1.457, 1.477)):
        box(ash, (x0, floor, BAR_FRONT + 0.021), (x1, 3.462, back - CLEAR))
    box(ash, (west_in + CLEAR, floor, 14.95), (1.455, floor + 0.092, 14.964))
    # Eight plain doors over the lid, a dark shadow line above them.
    door_lo, door_hi = floor + 0.096, top_under - 0.030
    left, right = -1.704, 1.454
    pitch_x = (right - left) / 8
    for i in range(8):
        box(ash, (left + pitch_x * i + 0.0015, door_lo, BAR_FRONT), (left + pitch_x * (i + 1) - 0.0015, door_hi, BAR_FRONT + 0.019), bevel=0.0015)
    box(parts.of("bronze", g), (west_in + CLEAR, door_hi + CLEAR, 14.94), (east_in - CLEAR, top_under - CLEAR, 14.95))
    # The stone top with a small overhang and an upstand against the wall.
    counter = parts.of("counter", g)
    # 40 mm of honed travertine, standing 32 mm proud of the doors so a hand finds its edge.
    box(counter, (BAR_W - 0.012, top_under, BAR_FRONT - 0.032), (BAR_E + 0.012, top, back - CLEAR), bevel=0.004)
    box(counter, (BAR_W, top + CLEAR, 15.598), (BAR_E, top + 0.092, back - CLEAR), bevel=0.002)

    # West bay: an open rack on three levels with two bottles lying on each.
    rack_x0, rack_x1 = west_in + CLEAR, -1.727 - CLEAR
    for level in range(3):
        y = door_lo + 0.265 * level
        box(ash, (rack_x0, y, BAR_FRONT + 0.02), (rack_x1, y + 0.018, back - 0.004))
        box(ash, (rack_x0, y + 0.018 + CLEAR, BAR_FRONT + 0.02), (rack_x1, y + 0.034, BAR_FRONT + 0.036))
        for n, x in enumerate((rack_x0 + 0.072, rack_x1 - 0.072)):
            bottle(parts.of("amber" if (n + level) % 2 == 0 else "olive", g, "ware"), (x, y + 0.018 + CLEAR + 0.036, 15.57 - 0.02 * n), axis="-z")
    # East bay: a 40 cm fridge behind dark glass.
    steel = parts.of("steel", g)
    box(steel, (1.489, floor, 14.925), (1.886, 3.460, back - 0.016), bevel=0.003)
    box(parts.of("black_glass", g), (1.482, door_lo, BAR_FRONT), (1.893, door_hi, BAR_FRONT + 0.021), bevel=0.002)
    box(steel, (1.497, door_lo + 0.20, BAR_FRONT - 0.018), (1.509, door_hi - 0.12, BAR_FRONT - CLEAR), bevel=0.002)

    # Behind: ash battens over a smoked backing, up to the valance.
    batten_lo, batten_hi = top + 0.092 + CLEAR, 5.498
    count = int((BAR_E - BAR_W - 0.034) / 0.068) + 1
    margin = (BAR_E - BAR_W - (0.068 * (count - 1) + 0.034)) / 2
    for i in range(count):
        x0 = BAR_W + margin + 0.068 * i
        box(ash, (x0, batten_lo, BATTEN_FRONT), (x0 + 0.034, batten_hi, BATTEN_BACK))
    box(parts.of("smoked", g), (BAR_W, batten_lo, BACKING_FRONT), (BAR_E, batten_hi, back - CLEAR))

    # A shelf with a light line under its front edge.
    shelf_top = 4.26
    box(ash, (-1.6, 4.22, 15.36), (1.6, shelf_top, BATTEN_FRONT - CLEAR), bevel=0.002)
    strip = ((-1.58, 4.216, 15.38), (1.58, 4.216, 15.38))
    box(parts.of("glow", g, "shelf_light"), (-1.58, 4.214, 15.372), (1.58, 4.218, 15.388))
    print(f"STAIRHALL shelf light: from {strip[0]} to {strip[1]}")

    # Ware, placed in groups as a person would leave them.
    on = top + CLEAR
    brass, glass = parts.of("brass", g, "ware"), parts.of("glass", g, "ware")
    box(brass, (-1.43, on, 15.20), (-1.01, on + 0.010, 15.46), bevel=0.003)
    tray = on + 0.010 + CLEAR
    lathe(glass, (-1.29, tray, 15.33), [(0.052, 0.0), (0.072, 0.02), (0.075, 0.10), (0.048, 0.165), (0.021, 0.195), (0.021, 0.245), (0.029, 0.25)], segments=10)
    lathe(glass, (-1.29, tray + 0.25 + CLEAR, 15.33), [(0.010, 0.0), (0.024, 0.02), (0.016, 0.045), (0.004, 0.05)], segments=8)
    tumbler(glass, (-1.115, tray, 15.27))
    tumbler(glass, (-1.105, tray, 15.39))
    lathe(parts.of("nickel", g, "ware"), (-0.60, on, 15.36), [(0.082, 0.0), (0.094, 0.015), (0.100, 0.20), (0.104, 0.205)], segments=10)
    bottle(parts.of("amber", g, "ware"), (0.48, on, 15.45), 1.05)
    bottle(parts.of("olive", g, "ware"), (0.600, on, 15.50), 1.0, kind="squat")
    bottle(glass, (0.715, on, 15.42), 0.95, kind="slim")
    lathe(parts.of("celadon", g, "ware"), (1.30, on, 15.40), [(0.032, 0.0), (0.050, 0.04), (0.056, 0.10), (0.032, 0.17), (0.022, 0.20), (0.029, 0.22)], segments=10)
    on_shelf = shelf_top + CLEAR
    for i in range(3):
        tumbler(glass, (-1.45 + 0.08 * i, on_shelf, 15.42), radius=0.032, height=0.088)
    for i in range(3):
        stem_glass(glass, (-1.41 + 0.085 * i, on_shelf, 15.52))
    for i, (role, scale, kind) in enumerate((("olive", 1.0, "wine"), ("amber", 1.0, "squat"), ("glass", 1.0, "slim"), ("amber", 0.86, "wine"))):
        bottle(parts.of(role, g, "ware"), (-0.56 + 0.105 * i, on_shelf, 15.47 + (0.02 if i % 2 else 0.0)), scale, kind=kind)
    x = 0.26
    for cloth, thick, tall in (("cloth_clay", 0.034, 0.238), ("cloth_slate", 0.042, 0.252), ("cloth_olive", 0.030, 0.226)):
        book(parts, cloth, x, x + thick, on_shelf, on_shelf + tall, 15.40, 15.57)
        x += thick + CLEAR
    y = on_shelf
    for cloth, thick in (("cloth_olive", 0.036), ("cloth_clay", 0.030)):
        book(parts, cloth, 0.50, 0.74, y, y + thick, 15.41, 15.57, lying=True)
        y += thick + CLEAR
    lathe(parts.of("celadon", g, "ware"), (1.16, on_shelf, 15.47), [(0.040, 0.0), (0.070, 0.018), (0.098, 0.058), (0.103, 0.063)], segments=10)
    return strip


# ---------------------------------------------------------------------------------------------
# Install, measure, look.


def materialise(parts, scene):
    made = []
    for (group, role, tag), bm in sorted(parts.meshes.items()):
        material = bpy.data.materials[MATERIALS[role]]
        name = f"{group}_{tag}__{material.name}" if tag else f"{group}__{material.name}"
        if bpy.data.objects.get(name):
            raise RuntimeError(f"two parts want the name {name}")
        bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
        for vert in bm.verts:
            vert.co = native(vert.co)
        bm.normal_update()
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(material)
        ob = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(ob)
        if group == PREFIX:
            ob["installationGroup"] = "arrival"
            ob["architectureComponent"] = "arrival-stair-hall"
        else:
            ob["installationGroup"] = "architecture"
        for key, value in TAGS[tag].items():
            ob[key] = value
        ob["stairHall"] = VERSION
        made.append(ob)
    parts.meshes.clear()
    return made


def headroom(scene, label=""):
    """Clear height straight up from the treads every 4 cm, at the axis and 0.8 m to each side."""
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    zones = (("passage", 11.60, HALL_SEA + 0.005), ("hall", HALL_SEA + 0.005, GATE_SEA), ("gate", GATE_SEA, COURT_SEA), ("court", COURT_SEA, COURT_INLAND), ("porch", COURT_INLAND, 30.62))
    least = {}
    for zone, z0, z1 in zones:
        z = z0
        while z < z1:
            for x in (AXIS - 0.8, AXIS, AXIS + 0.8):
                floor, _ = cast_down(scene, depsgraph, x, pitch(z) + 0.5, z, far=1.2)
                if floor is None:
                    continue
                ceiling, owner = cast_up(scene, depsgraph, x, floor + 0.01, z, far=8.0)
                if ceiling is None:
                    continue
                clear = ceiling - floor
                if zone not in least or clear < least[zone][0]:
                    least[zone] = (clear, round(x, 3), round(z, 3), owner)
            z += 0.04
    for zone, _, _ in zones:
        value = least.get(zone)
        text = "open to the sky" if value is None else f"{value[0]:.4f} at x {value[1]}, z {value[2]} under {value[3]}"
        print(f"STAIRHALL headroom {label} {zone}: {text}")
    return least


def summary(objects, changes):
    occluders = 0
    print(f"STAIRHALL {len(objects)} new objects")
    for ob in objects:
        count = triangles_of(ob)
        flag = counts_as_occluder(ob)
        occluders += count if flag else 0
        print(f"STAIRHALL   {ob.name}: {count} triangles{' (occluder)' if flag else ''}")
    removed = changes["occluderTrianglesRemoved"]
    net = occluders - removed
    print(f"STAIRHALL occluder triangles: {occluders} added, {removed} removed by the changes, net {net:+d}")
    for name, delta in changes["trianglesChanged"].items():
        print(f"STAIRHALL   changed {name}: {delta:+d} triangles")
    if net > 3700:
        print(f"STAIRHALL WARNING: the net {net} is over the static light field's 3,700 spare triangles")
    else:
        print(f"STAIRHALL the net fits the static light field's 3,700 spare triangles ({3700 - net} left)")
    return occluders, net


def install(scene=None):
    scene = scene or bpy.context.scene
    if scene.get("arrivalStairHallVersion") or any(ob.name.startswith((PREFIX, BAR_PREFIX)) for ob in bpy.data.objects):
        raise RuntimeError("the stair hall is already in this file")
    missing = sorted(name for name in MATERIALS.values() if bpy.data.materials.get(name) is None)
    if missing:
        raise RuntimeError(f"the house file has no materials named {missing}")
    before = headroom(scene, "before")
    changes = change_existing(scene)
    rng = random.Random(SEED)
    parts = Parts()
    rail_ends, rim = build_stair(parts, scene)
    build_planting(parts, rng, scene)
    shelf = build_bar(parts)
    objects = materialise(parts, scene)
    scene["arrivalStairHallVersion"] = VERSION
    bpy.context.view_layer.update()
    occluders, net = summary(objects, changes)
    after = headroom(scene, "after")
    if abs(after["passage"][0] - before["passage"][0]) > 1e-4:
        print("STAIRHALL WARNING: the passage headroom changed")
    for zone in ("hall", "gate", "court"):
        if zone in after and after[zone][0] < 2.4:
            print(f"STAIRHALL WARNING: {zone} headroom {after[zone][0]:.3f} is under 2.4")
    return {"objects": objects, "changes": changes, "railLight": rail_ends, "shelfLight": shelf, "rim": rim, "bedLights": BED_LIGHTS, "occluders": occluders, "net": net, "headroom": {"before": before, "after": after}}


VIEWS = (
    ("01-top-of-stair", (0.2, 9.9, 30.3), (0.2, 6.2, 22.0), 75),
    ("02-court-flight", (0.2, 8.25, 27.6), (0.2, 5.0, 21.0), 75),
    ("03-upper-landing", (0.2, 6.96, 25.3), (0.0, 3.4, 19.0), 75),
    ("04-gate", (0.2, 6.25, 23.3), (-0.6, 2.9, 18.2), 80),
    ("05-hall-flight", (0.2, 5.3, 21.8), (-0.9, 2.6, 17.4), 80),
    ("06-landing-garden", (0.9, 4.2, 19.5), (-3.2, 3.9, 19.2), 85),
    ("07-landing-up", (0.4, 4.2, 19.3), (-1.2, 8.0, 20.0), 95),
    ("08-landing-down", (0.2, 4.2, 19.6), (0.2, 1.6, 14.5), 75),
    ("09-first-flight-up", (0.2, 2.9, 16.6), (-0.4, 5.2, 23.0), 85),
    ("10-passage-up", (0.2, 1.6, 12.4), (0.0, 3.4, 18.8), 75),
    ("11-court-up", (0.2, 6.96, 24.9), (0.2, 9.6, 30.5), 80),
    ("12-garden-over-court", (5.2, 11.8, 29.5), (0.0, 8.0, 24.6), 60),
    ("13-bar", (-0.9, 4.2, 12.4), (0.2, 3.4, 15.5), 70),
    ("14-bar-west", (-3.4, 4.1, 13.7), (0.6, 3.3, 15.3), 70),
    ("15-bar-close", (1.0, 4.0, 13.9), (1.5, 3.2, 15.4), 60),
    ("16-maple-well", (-0.9, 4.3, 19.0), (-2.9, 8.2, 19.6), 85),
    ("17-hall-from-passage", (0.2, 2.75, 15.6), (-1.4, 3.9, 19.6), 85),
    ("18-garden-plan", (-2.5, 9.0, 19.7), (-2.5, 2.0, 19.69), 70),
)
# The daylight study: Cycles at a real sun for La Jolla, one exposure for every view, and the
# brightness of the walking surface measured in linear light, zone by zone along the stair.
CYCLES_VIEWS = ("02-court-flight", "04-gate", "05-hall-flight", "06-landing-garden", "08-landing-down", "13-bar")
NIGHT_VIEWS = ("05-hall-flight", "06-landing-garden", "13-bar", "15-bar-close")
MOMENTS = {
    # name: (UTC time, sun on); the solstice noon is the hard case, the sun about 34 degrees up.
    "winter-noon": ((2026, 12, 21, 20, 0), True),
    "equinox-afternoon": ((2026, 3, 20, 22, 30), True),
    "night": ((2026, 12, 21, 5, 0), False),
}
LA_JOLLA = (32.85, -117.27)
EXPOSURE = -1.0  # one value for every daylight view; the night views have their own
NIGHT_EXPOSURE = 1.5
# Zones of the walking surface along the stair (web z), for the brightness measurement.
ZONES = (
    ("court", 24.62, 27.62),
    ("gate", 21.45, 24.62),
    ("hall flight", 20.02, 21.45),
    ("landing", 18.62, 20.02),
    ("first flight in the hall", 16.40, 18.62),
    ("passage", 11.40, 16.36),
)
WALKING = ("core_arrival_B_treads__pale oak", "core_arrival_B_compression_floor")


def sun_position(when, latitude=LA_JOLLA[0], longitude=LA_JOLLA[1]):
    """Elevation and azimuth (degrees, azimuth clockwise from north) by the NOAA approximation."""
    import datetime

    t = datetime.datetime(*when, tzinfo=datetime.timezone.utc)
    day = t.timetuple().tm_yday
    hours = t.hour + t.minute / 60
    gamma = 2 * math.pi / 365 * (day - 1 + (hours - 12) / 24)
    eqtime = 229.18 * (0.000075 + 0.001868 * math.cos(gamma) - 0.032077 * math.sin(gamma) - 0.014615 * math.cos(2 * gamma) - 0.040849 * math.sin(2 * gamma))
    decl = 0.006918 - 0.399912 * math.cos(gamma) + 0.070257 * math.sin(gamma) - 0.006758 * math.cos(2 * gamma) + 0.000907 * math.sin(2 * gamma) - 0.002697 * math.cos(3 * gamma) + 0.00148 * math.sin(3 * gamma)
    solar = hours * 60 + eqtime + 4 * longitude
    hour_angle = math.radians(solar / 4 - 180)
    lat = math.radians(latitude)
    cos_zenith = math.sin(lat) * math.sin(decl) + math.cos(lat) * math.cos(decl) * math.cos(hour_angle)
    zenith = math.acos(max(-1.0, min(1.0, cos_zenith)))
    azimuth = math.degrees(math.atan2(math.sin(hour_angle), math.cos(hour_angle) * math.sin(lat) - math.tan(decl) * math.cos(lat))) + 180
    return 90 - math.degrees(zenith), azimuth % 360


def toward_sun(elevation, azimuth):
    """The direction to the sun in the house frame: x north, -y east (inland), z up."""
    e, a = math.radians(elevation), math.radians(azimuth)
    return Vector((math.cos(e) * math.cos(a), -math.cos(e) * math.sin(a), math.sin(e)))


def gpu(scene):
    scene.render.engine = "CYCLES"
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            preferences.compute_device_type = kind
        except TypeError:
            continue
        preferences.get_devices()
        if any(device.type == kind for device in preferences.devices):
            break
    for device in preferences.devices:
        device.use = device.type != "CPU"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 5
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8


GLOW_COLOURS = {
    "arrival-handrail": ((1.0, 0.72, 0.46), 9.0),
    "arrival-bed-light": ((1.0, 0.76, 0.52), 40.0),
    "private-bar-shelf": ((1.0, 0.72, 0.46), 9.0),
    "entrance": ((1.0, 0.80, 0.62), 25.0),
    "back-wall-graze": ((1.0, 0.72, 0.46), 6.0),
}


def study_materials(night):
    """What the real-time scene does by name, made explicit for Cycles: its glass transmits (the house
    file's glass is an opaque Principled with alpha blending, which a path tracer reads as a solid
    lid), and at night the fixtures that carry an installation glow emit."""
    for material in bpy.data.materials:
        if not material.use_nodes or "glass" not in material.name.lower():
            continue
        for node in material.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED" and "Transmission Weight" in node.inputs and "bottle" not in material.name.lower() and "tv black" not in material.name.lower():
                node.inputs["Transmission Weight"].default_value = 1.0
                node.inputs["Roughness"].default_value = min(node.inputs["Roughness"].default_value, 0.05)
    cache = {}
    for ob in bpy.context.scene.objects:
        tag = ob.get("installationGlow")
        if ob.type != "MESH" or not tag:
            continue
        colour, strength = GLOW_COLOURS.get(tag, ((1.0, 0.74, 0.5), 6.0))
        if tag not in cache:
            material = bpy.data.materials.new(f"study glow {tag}")
            material.use_nodes = True
            bsdf = material.node_tree.nodes["Principled BSDF"]
            bsdf.inputs["Base Color"].default_value = (*colour, 1)
            bsdf.inputs["Emission Color"].default_value = (*colour, 1)
            bsdf.inputs["Emission Strength"].default_value = strength if night else 0.0  # daylight is measured on its own
            cache[tag] = material
        for slot in ob.material_slots:
            slot.material = cache[tag]


def setup_moment(scene, moment):
    when, sun_on = MOMENTS[moment]
    world = bpy.data.worlds.new(f"stair hall study {moment}")
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    for ob in [ob for ob in scene.objects if ob.get("stairHallStudySun")]:
        bpy.data.objects.remove(ob, do_unlink=True)
    if sun_on:
        elevation, azimuth = sun_position(when)
        direction = toward_sun(elevation, azimuth)
        sky = nodes.new("ShaderNodeTexSky")
        sky.sky_type = "NISHITA"
        sky.sun_disc = True
        sky.sun_elevation = math.radians(elevation)
        # Blender's Nishita sun points along (-sin r, cos r) in plan for rotation r (measured on 4.5).
        sky.sun_rotation = math.atan2(-direction.x, direction.y)
        sky.altitude = 30
        links.new(sky.outputs["Color"], nodes["Background"].inputs["Color"])
        nodes["Background"].inputs["Strength"].default_value = 0.12
        scene.view_settings.exposure = EXPOSURE
        print(f"STAIRHALL study {moment}: sun {elevation:.1f} degrees up at azimuth {azimuth:.1f}")
    else:
        nodes["Background"].inputs["Color"].default_value = (0.012, 0.018, 0.035, 1)
        nodes["Background"].inputs["Strength"].default_value = 0.4
        scene.view_settings.exposure = NIGHT_EXPOSURE
    scene.world = world
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "None"


def study_passes(scene, directory):
    """Combined, object index and position, each written as its own linear EXR by the compositor."""
    layer = scene.view_layers[0]
    layer.use_pass_object_index = True
    layer.use_pass_position = True
    for ob in scene.objects:
        ob.pass_index = 1 if ob.name in WALKING else 0
    scene.use_nodes = True
    tree = scene.node_tree
    for node in list(tree.nodes):
        tree.nodes.remove(node)
    layers = tree.nodes.new("CompositorNodeRLayers")
    composite = tree.nodes.new("CompositorNodeComposite")
    tree.links.new(layers.outputs["Image"], composite.inputs["Image"])
    out = tree.nodes.new("CompositorNodeOutputFile")
    out.base_path = str(directory)
    out.format.file_format = "OPEN_EXR"
    out.format.color_depth = "32"
    out.file_slots.clear()
    for name in ("Image", "IndexOB", "Position"):
        out.file_slots.new(name)
        tree.links.new(layers.outputs[name], out.inputs[name])
    return out


def read_exr(path):
    import numpy as np

    image = bpy.data.images.load(str(path), check_existing=False)
    width, height = image.size
    data = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(data)
    bpy.data.images.remove(image)
    return data.reshape(height, width, 4)


def measure(directory, name):
    import numpy as np

    frame = f"{bpy.context.scene.frame_current:04d}"
    colour = read_exr(Path(directory) / f"Image{frame}.exr")
    index = read_exr(Path(directory) / f"IndexOB{frame}.exr")
    position = read_exr(Path(directory) / f"Position{frame}.exr")
    luminance = 0.2126 * colour[..., 0] + 0.7152 * colour[..., 1] + 0.0722 * colour[..., 2]
    walking = index[..., 0] > 0.5
    web_z = -position[..., 1]
    result = {}
    for zone, z0, z1 in ZONES:
        mask = walking & (web_z >= z0) & (web_z < z1)
        count = int(mask.sum())
        if count < 400:
            continue
        values = np.sort(luminance[mask])
        result[zone] = {"pixels": count, "mean": float(values.mean()), "darkestTenth": float(values[: max(1, count // 10)].mean())}
    for suffix in ("Image", "IndexOB", "Position"):
        source = Path(directory) / f"{suffix}{frame}.exr"
        if suffix == "Image":
            source.replace(Path(directory) / f"{name}.exr")
        else:
            source.unlink()
    return result


def preview(directory, names=None, cycles=False, moments=("winter-noon",)):
    scene = bpy.context.scene
    Path(directory).mkdir(parents=True, exist_ok=True)
    for ob in scene.objects:
        if ob.get("shadowOnly"):
            ob.hide_render = True
    scene.render.resolution_x, scene.render.resolution_y = 1280, 800
    scene.render.resolution_percentage = 100
    data = bpy.data.cameras.new("stair_hall_preview")
    camera = bpy.data.objects.new("stair_hall_preview", data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    if not cycles:
        scene.render.engine = "BLENDER_WORKBENCH"
        shading = scene.display.shading
        shading.light, shading.color_type = "STUDIO", "MATERIAL"
        shading.show_shadows, shading.shadow_intensity = True, 0.3
        shading.show_cavity, shading.cavity_type = True, "BOTH"
        scene.display.render_aa = "8"
        moments = (None,)
    else:
        gpu(scene)
    measured = {}
    for moment in moments:
        if cycles:
            study_materials(moment == "night")
            setup_moment(scene, moment)
            study_passes(scene, directory)
        default = NIGHT_VIEWS if moment == "night" else CYCLES_VIEWS if cycles else None
        chosen = [view for view in VIEWS if (names and view[0] in names) or (not names and (default is None or view[0] in default))]
        for name, eye, at, fov in chosen:
            camera.location = native(eye)
            camera.rotation_euler = (native(at) - native(eye)).to_track_quat("-Z", "Y").to_euler()
            data.sensor_fit, data.angle = "HORIZONTAL", math.radians(fov)
            data.clip_start, data.clip_end = 0.02, 400
            label = f"{name}-{moment}" if moment else name
            scene.render.filepath = str(Path(directory) / f"{label}.png")
            bpy.ops.render.render(write_still=True)
            if cycles:
                measured[label] = measure(directory, label)
                print(f"STAIRHALL measured {label}: " + "; ".join(f"{zone} mean {v['mean']:.4f} darkest tenth {v['darkestTenth']:.4f}" for zone, v in measured[label].items()))
            print(f"STAIRHALL rendered {scene.render.filepath}")
    if cycles:
        (Path(directory) / "brightness.json").write_text(json.dumps(measured, indent=2) + "\n", encoding="utf-8")
    return measured


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def receipt(path, sha, result):
    manifest = json.loads((ROOT / "assets/models/home/manifest.json").read_text(encoding="utf-8"))
    door = next(entry for entry in manifest["estateDoors"] if entry["id"] == "main")
    data = {
        "sourceSha256": EXPECTED_SOURCE,
        "outputSha256": sha,
        "routeProbes": manifest["walk"]["mainEntryRoute"],
        "nativeTerminal": [0.195, -10.99, 0],
        "door": {"id": "main", "nodes": door["nodes"], "pivot": door["pivot"]},
        "railLight": result["railLight"],
        "shelfLight": result["shelfLight"],
        "rockCut": result["changes"]["rockCut"],
        "eastCeiling": result["changes"]["eastCeiling"],
        "occluderTriangles": {"added": result["occluders"], "removed": result["changes"]["occluderTrianglesRemoved"], "net": result["net"]},
    }
    if len(data["routeProbes"]) != 61:
        raise RuntimeError("the route must keep its 61 stations")
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"STAIRHALL receipt {path}")


def main():
    arguments = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    options = {a.split("=", 1)[0]: (a.split("=", 1)[1] if "=" in a else True) for a in arguments}
    source = Path(bpy.data.filepath)
    if bpy.app.version[:2] != (4, 5):
        raise RuntimeError("use Blender 4.5")
    moments = options["--moments"].split(",") if isinstance(options.get("--moments"), str) else ["winter-noon"]
    names = options["--views"].split(",") if isinstance(options.get("--views"), str) else None
    if "--study-only" in options:
        # The same study on a house that already holds a stair hall (an earlier candidate, or the
        # installed house): nothing is built and nothing is saved.
        if not any(ob.name.startswith(PREFIX) for ob in bpy.data.objects):
            raise RuntimeError("--study-only needs a house file with the stair hall in it")
        preview(options["--preview"], names, cycles=bool(options.get("--daylight")), moments=moments)
        print("STAIRHALL study only; the house file was not saved")
        return
    if digest(source) != EXPECTED_SOURCE:
        raise RuntimeError(f"{source} is not the house file this script was written against")
    result = install()
    if "--save-copy" in options:
        target = Path(options["--save-copy"]).resolve()
        if ROOT.resolve() in target.parents:
            raise RuntimeError("save the candidate outside the repository")
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(target), copy=True, compress=True)
        receipt(target.with_name(target.stem + "-receipt.json"), digest(target), result)
    if "--preview" in options:
        preview(options["--preview"], names, cycles=bool(options.get("--daylight")), moments=moments)
        print("STAIRHALL preview only; the house file was not saved")
        return
    if "--install" in options:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_mainfile()
        if isinstance(options.get("--receipt"), str):
            receipt(options["--receipt"], digest(source), result)
        print("STAIRHALL installed and saved")
    elif "--save-copy" not in options:
        print("STAIRHALL built in memory; pass --preview=<directory>, --save-copy=<path> or --install")


if __name__ == "__main__":
    main()
