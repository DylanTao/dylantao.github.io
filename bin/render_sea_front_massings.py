"""The house from the sea: three massings over the real model, rendered without saving the house.

docs/house/sea-front-massing.md is the write-up. Move D of docs/house/architecture-review-2026-12-07.md.

Renders (Blender 4.5 LTS, from the repository root; Cycles on the GPU for the lit views):
  blender -b --python-exit-code 1 --python bin/render_sea_front_massings.py -- --out=DIR
    [--states=present,stratum,lantern,wing] [--views=sea-day,sea-dusk,sea-night,north,terrace,section]
    [--samples=48] [--scale=100]
Sheets (plain Python 3 with Pillow, after the renders):
  python bin/render_sea_front_massings.py --sheets --out=DIR --docs=docs/images

The script opens artwork/coastal-home/coastal-home.blend, hides what an option replaces, adds that option's
volumes in memory, renders and exits. It never saves the house file.

Blender coordinates, as in the house file: Z up, +Y toward the sea (west), +X north. Measured December 7, 2026
(see the document for the full table): the main floor, the terrace and the pool deck are z 0; the living room's
glass stands at y -3.5 (x -5.1 to 5.1, 6.0 m high under an arched head), the study's at y -0.8 (x -12.5 to -8.7,
5.7 m), the bedroom's at y -3.4 (x -8.4 to -5.3, z 1.5 to 5.1), the gym opens at y -1.5 (x 6 to 11, 3.5 m);
the terrace ends at y 4.8, 6.7 m over the beach; the bar (listening room) projects to y 10.2 at x -12.7 to -8.4
with the supper gallery on its roof at z 3.06; the south headland's rock canopy hangs over the south wing at
z 5.8 out to y 14.1, and its sloping top is the flat "triangle" the review names. Sea level is taken at z -7.45.
"""

import json
import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARGS = {a.split("=", 1)[0][2:]: (a.split("=", 1)[1] if "=" in a else "1") for a in sys.argv if a.startswith("--")}
OUT = Path(ARGS.get("out", ".jekyll-cache/visual-qa/sea-front"))
OUT = OUT if OUT.is_absolute() else ROOT / OUT

STATES = ["present", "stratum", "lantern", "wing"]
TITLES = {"present": "The house now", "stratum": "1. The stratum", "lantern": "2. The lantern row", "wing": "3. The wing"}

# ---------------------------------------------------------------------------------------------------------------
# The sun, after assets/js/home-scene/daylight.mjs (NOAA's fractional-year approximation, La Jolla 32.83 N,
# 117.27 W). Returns (north, up, east); in Blender that is (x, z, -y).


def sun_vector(year, month, day, minute, offset):
    import datetime

    doy = (datetime.date(year, month, day) - datetime.date(year, 1, 1)).days + 1
    days = 366 if year % 4 == 0 else 365
    g = 2 * math.pi / days * (doy - 1 + (minute / 60 - 12) / 24)
    eq = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g) - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
    dec = (
        0.006918
        - 0.399912 * math.cos(g)
        + 0.070257 * math.sin(g)
        - 0.006758 * math.cos(2 * g)
        + 0.000907 * math.sin(2 * g)
        - 0.002697 * math.cos(3 * g)
        + 0.00148 * math.sin(3 * g)
    )
    ha = math.radians((minute + eq + 4 * -117.27 - 60 * offset) / 4 - 180)
    lat = math.radians(32.83)
    east = -math.cos(dec) * math.sin(ha)
    up = math.sin(lat) * math.sin(dec) + math.cos(lat) * math.cos(dec) * math.cos(ha)
    north = math.cos(lat) * math.sin(dec) - math.sin(lat) * math.cos(dec) * math.cos(ha)
    return north, up, east


# The hours the document reads: (label, year, month, day, minute, UTC offset).
HOURS = {
    "day": ("7 Dec, 3:00 pm", 2026, 12, 7, 15 * 60, -8),
    "dusk": ("7 Dec, 4:55 pm", 2026, 12, 7, 16 * 60 + 55, -8),
    "night": ("7 Dec, 9:00 pm", 2026, 12, 7, 21 * 60, -8),
}
SECTION_RAYS = [
    # label, date, minute, offset, style
    ("21 Dec noon", (2026, 12, 21), 12 * 60, -8, "solid"),
    ("21 Jun noon", (2026, 6, 21), 12 * 60, -7, "solid"),
    ("21 Dec 3 pm", (2026, 12, 21), 15 * 60, -8, "dash"),
    ("21 Jun 5 pm", (2026, 6, 21), 17 * 60, -7, "dash"),
]


def profile(sun):
    """The sun's direction projected on a section cut perpendicular to the cliff: (seaward, up), normalised."""
    _north, up, east = sun
    west = -east
    n = math.hypot(west, up)
    return west / n, up / n


if "--sheets" in sys.argv:
    # Sheet mode runs in plain Python; see make_sheets() at the end of the file.
    pass
else:
    import bmesh
    import bpy
    from mathutils import Vector

    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "artwork/coastal-home/coastal-home.blend"))
    scene = bpy.context.scene
    LOG = {"hidden": {}, "added": {}, "removedTris": {}, "addedTris": {}, "cameras": {}}

    def tris_of(obj):
        return sum(len(p.vertices) - 2 for p in obj.data.polygons) if obj.type == "MESH" else 0

    # Objects that exist only to cast shadows in the browser stay out of the camera here.
    for obj in scene.objects:
        if obj.get("shadowOnly"):
            obj.visible_camera = False

    # -----------------------------------------------------------------------------------------------------------
    # Materials: the four tones of what is new, the lit glass for dusk and night, the sea.

    def flat(name, rgb, rough=0.9, metal=0.0):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        mat.diffuse_color = (*rgb, 1)
        return mat

    MAT = {
        "rock": flat("massing cut rock", (0.80, 0.68, 0.50)),
        "rock_b": flat("massing cut rock, darker bed", (0.72, 0.60, 0.43)),
        "rock_c": flat("massing cut rock, paler bed", (0.86, 0.75, 0.57)),
        "cedar": flat("massing cedar", (0.55, 0.30, 0.16), 0.8),
        "bronze": flat("massing bronze", (0.10, 0.075, 0.055), 0.55),
        "glass": flat("massing glass", (0.075, 0.10, 0.12), 0.18),
        "figure": flat("massing figure", (0.12, 0.12, 0.13)),
    }
    lit = bpy.data.materials.new("massing lit glass")
    lit.use_nodes = True
    nodes = lit.node_tree.nodes
    nodes.remove(nodes["Principled BSDF"])
    emission = nodes.new("ShaderNodeEmission")
    emission.inputs["Color"].default_value = (1.0, 0.66, 0.36, 1)
    emission.inputs["Strength"].default_value = 9.0
    lit.node_tree.links.new(emission.outputs[0], nodes["Material Output"].inputs[0])
    MAT["lit"] = lit
    sea_mat = flat("massing sea", (0.035, 0.075, 0.09), 0.35)
    edge = bpy.data.materials.new("massing frameless glass")
    edge.use_nodes = True
    eb = edge.node_tree.nodes["Principled BSDF"]
    eb.inputs["Base Color"].default_value = (0.85, 0.93, 0.95, 1)
    eb.inputs["Roughness"].default_value = 0.02
    eb.inputs["Transmission Weight"].default_value = 1.0
    edge.diffuse_color = (0.6, 0.7, 0.75, 0.4)
    MAT["edge"] = edge

    # The sea: a plain plane at sea level beyond the beach (the house file carries no ocean; the browser draws it).
    sea_mesh = bpy.data.meshes.new("massing sea")
    sea_mesh.from_pydata([(-400, 12, -7.45), (400, 12, -7.45), (400, 600, -7.45), (-400, 600, -7.45)], [], [(0, 1, 2, 3)])
    sea_mesh.materials.append(sea_mat)
    sea = bpy.data.objects.new("massing sea", sea_mesh)
    scene.collection.objects.link(sea)

    # -----------------------------------------------------------------------------------------------------------
    # Geometry helpers. Every study volume is tagged so it can be counted and swapped.

    def make(name, kind, verts, faces):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(MAT[kind])
        obj = bpy.data.objects.new(name, mesh)
        obj["massing"] = kind
        return obj

    def box(name, kind, lo, hi):
        (x0, y0, z0), (x1, y1, z1) = lo, hi
        verts = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        return make(name, kind, verts, faces)

    def prism(name, kind, plan, z0, z1):
        """A plan polygon (x, y), counter-clockwise seen from above, extruded from z0 to z1."""
        n = len(plan)
        verts = [(x, y, z0) for x, y in plan] + [(x, y, z1) for x, y in plan]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
        faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return make(name, kind, verts, faces)

    def xprism(name, kind, profile_yz, x0, x1):
        """A section polygon (y, z) extruded along x from x0 to x1."""
        n = len(profile_yz)
        verts = [(x0, y, z) for y, z in profile_yz] + [(x1, y, z) for y, z in profile_yz]
        faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
        faces += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
        return make(name, kind, verts, faces)

    def offset_plan(plan, dy):
        return [(x, y - dy) for x, y in plan]

    def glazing(name, x0, x1, y, z0, z1, bay=1.5, frame=True):
        """A glass plane with slim bronze mullions at one steady rhythm, a head and a sill."""
        parts = [box(name + " glass", "glass", (x0, y - 0.02, z0), (x1, y + 0.02, z1))]
        if frame:
            count = max(1, round((x1 - x0) / bay))
            for i in range(count + 1):
                x = x0 + (x1 - x0) * i / count
                parts.append(box(f"{name} mullion {i}", "bronze", (x - 0.03, y, z0), (x + 0.03, y + 0.1, z1)))
            parts.append(box(name + " head", "bronze", (x0, y, z1 - 0.06), (x1, y + 0.1, z1)))
            parts.append(box(name + " sill", "bronze", (x0, y, z0), (x1, y + 0.1, z0 + 0.06)))
        return parts

    def frameless(name, pts, z0, z1):
        """A frameless glass edge along a polyline (x, y), 20 mm thick."""
        parts = []
        for i in range(len(pts) - 1):
            (ax, ay), (bx, by) = pts[i], pts[i + 1]
            lo = (min(ax, bx) - 0.01, min(ay, by) - 0.01, z0)
            hi = (max(ax, bx) + 0.01, max(ay, by) + 0.01, z1)
            parts.append(box(f"{name} {i}", "edge", lo, hi))
        return parts

    # -----------------------------------------------------------------------------------------------------------
    # What goes in every option: the black steel grid, the red-brown pergola, the brass rails, the flat cut.

    def named(*prefixes):
        return [o for o in scene.objects if o.type == "MESH" and any(o.name.startswith(p) for p in prefixes)]

    STEEL_AND_GLASS = named(
        "core_facade__dark_bronze",
        "core_facade__facade_low-iron_glass",
        "core_facade_lunette_frame",
        "core_facade_lunette_glass",
        "core_facade_door_kitchen",
        "core_facade_door_lounge",
        "core_estate_library_facade__",
        "core_estate_library_glazing__",
        "sleep_fin_window__",
        "core_gym_front_frame",
        "core_workout_garden_retracting_frames",
        "core_workout_garden_parked_glazing",
        "core_library_patio_door__",
        "library_patio_frame__",
    )
    PERGOLA_AND_RAILS = named(
        "core_listening_gallery_posts",
        "core_listening_gallery_beams",
        "core_listening_gallery_lintel",
        "core_listening_gallery_ceiling_slats",
        "core_estate_pavilion__brushed brass",
        "core_estate_pavilion__festoon",
        "core_estate_terrace__brushed brass",
        "core_estate_guard__",
        "core_speakeasy_loggia_wind_guard",
    )
    FLAT_CUT = named(
        "core_estate_library_liftaway_roof",
        "core_retreat_roof_planting__core_estate_library_liftaway",
        "core_liftaway_cave_ceiling",
        "core_bathwing_liftaway_roof",
    )
    # The bar's outer walls (umber lime plaster) and its gable: the honey "cabin" seen from the sea.
    CABIN = named("core_speakeasy_walls__bar umber", "core_speakeasy_gable__")
    # The window glass of the present house, lit at dusk and at night.
    WINDOWS_NOW = named(
        "core_facade__facade_low-iron_glass",
        "core_facade_lunette_glass",
        "core_facade_door_kitchen",
        "core_facade_door_lounge",
        "core_estate_library_glazing__",
        "sleep_fin_window__facade",
        "core_speakeasy_panorama__",
        "core_speakeasy_window_sidelight__",
        "core_workout_garden_cold_window__",
        "core_tea_garden_window_",
        "core_library_patio_door__facade",
    )
    # The gym stands open to the lawn (its glass is parked); at night its opening is drawn lit too.
    GYM_OPENING_NOW = [box("present gym opening glow", "glass", (6.05, -2.05, 0.02), (10.95, -2.0, 2.55))]
    COMMON_HIDE = STEEL_AND_GLASS + PERGOLA_AND_RAILS + FLAT_CUT + CABIN

    # -----------------------------------------------------------------------------------------------------------
    # Shared by the three options.

    # The south headland's canopy over the study, the supper terrace, the bar and the supper gallery is kept as
    # rock, but re-carved in level benches along its beds instead of the sloping flat "triangle" (z 5.75 under it,
    # as now; its front stepped back from y 14.1 to 13.0, 11.6, 10.0 and 8.4).
    def strata(name, x0, x1, z0, z1, front, back, seed, thick=(0.55, 1.15), jog=0.35, seg=(2.2, 4.8)):
        """Cut rock in horizontal beds of uneven thickness, each bed split along x into lengths whose fronts
        stand a little forward or back of `front` (y): rock quarried along its beds, not a smooth slab.
        `back` is a y, or a function of the bed's base height."""
        rnd = random.Random(seed)
        parts, z, i, bed_index = [], z0, 0, seed % 3
        while z < z1 - 0.05:
            t = min(z1 - z, rnd.uniform(*thick))
            if z1 - (z + t) < 0.35:
                t = z1 - z
            bed_offset, x = rnd.uniform(-jog, jog), x0
            while x < x1 - 0.05:
                w = min(x1 - x, rnd.uniform(*seg))
                if x1 - (x + w) < 1.2:
                    w = x1 - x
                f = front + bed_offset + rnd.uniform(-jog / 2, jog / 2)
                b = back(z) if callable(back) else back
                parts.append(box(f"{name} {i}", ("rock", "rock_b", "rock_c")[bed_index % 3], (x, b, z), (x + w, f, z + t)))
                x, i = x + w, i + 1
            z += t
            bed_index += 1
        return parts

    def south_canopy(soffit="rock", z0=5.9, top_setback=0.8):
        """Front about y 12.6 (the old sloping roof reached 14.1); top 9.6 at the front as the old roof's front
        was 9.4, then one bed set well back to 10.8."""
        x0, x1 = -12.9, -6.5
        parts = strata("south canopy", x0, x1, z0, 9.6, 12.6, -8.7, seed=11)
        parts.append(box("south canopy top bed", "rock", (x0, -8.7, 9.6), (x1 - top_setback, 8.0, 10.8)))
        parts.append(box("south canopy soffit", soffit, (x0, -1.0, 5.75), (x1, 13.0, 5.9)))
        return parts

    def terrace_edges():
        # Keep the built stair rails and the return around the upper landing.
        # End the lower glass at the existing post instead of glazing over
        # the approach. See coastal_supper_approach.py and coastal_supper_gallery.py.
        return (
            frameless("terrace edge", [(-7.23, 4.78), (7.9, 4.78)], 0.0, 1.05)
            + frameless("loggia edge", [(-11.94, 12.24), (-8.42, 12.24)], -0.02, 0.95)
        )

    def bar_in_rock():
        """The bar's outer walls, now plaster and a honey gable, read as the rock it is cut into."""
        return [
            box("bar front, cut rock", "rock", (-12.7, 10.16, -0.05), (-10.24, 10.32, 2.95)),
            box("bar front above window", "rock", (-10.24, 10.16, 1.84), (-8.4, 10.32, 2.95)),
            box("bar front below window", "rock", (-10.24, 10.16, -0.05), (-8.4, 10.32, 0.8)),
            box("bar front pier", "rock", (-8.74, 10.16, 0.8), (-8.4, 10.32, 1.84)),
            box("bar flank, cut rock", "rock", (-8.56, 6.0, -0.05), (-8.4, 10.32, 2.95)),
            box("bar parapet", "rock", (-12.7, 6.0, 2.95), (-8.4, 6.3, 3.06)),
        ]

    def windows(*parts):
        for part in parts:
            if part.get("massing") == "glass":
                part["window"] = True
        return list(parts)

    # -----------------------------------------------------------------------------------------------------------
    # 1. The stratum. One level brow at the canopy's height, z 5.75, across the whole front, its underside lined
    # in cedar; the glass stands back under it at its present lines, in slim bronze frames at one rhythm (1.5 m).
    # Brow depth: 3.0 m over the living room. The gym sill is diagonal, from y -5.2 to -1.5.
    # The north shelf of rock that now hangs over
    # the lawn at z 3.3 to 3.7 is cut up to the brow, so the slot runs unbroken from rock to rock.
    BROW_FRONT = [(-12.9, 13.0), (-7.2, 13.0), (-6.6, 9.0), (-6.0, 4.0), (-5.4, 0.6), (-5.0, -0.5), (5.4, -0.5), (6.2, 1.0), (11.2, 1.5), (13.0, 3.2), (15.4, 8.2)]

    def gym_upper_light():
        # Keep the arch and threshold of coastal_workout_garden.py. The
        # separate gym lid ends at y -3.725. Only the outer end of the
        # diagonal can take light above the 3.7 m ceiling of the weights bay.
        start = Vector((6.0, -5.2, 0.0))
        run = Vector((5.0, 3.7, 0.0))
        length = run.length
        along = run.normalized()
        normal = Vector((-along.y, along.x, 0))
        # Rebuild the curved strip at a constant top level. Its bottom
        # overlaps the bronze reveal by 10 mm throughout all 48 segments.
        frame = bpy.data.objects["core_gym_front_frame"]
        reveal = {}
        for vertex in frame.data.vertices:
            offset = frame.matrix_world @ vertex.co - start
            station = along.dot(offset) * 48 / length
            i = round(station)
            if abs(station - i) < 0.001 and abs(normal.dot(offset)) < 0.05:
                reveal[i] = max(reveal.get(i, 0.0), offset.z)
        if not all(2.62 < reveal.get(i, 0) < 3.55 for i in range(49)):
            raise ValueError("The 48-segment gym reveal has changed. Check the opening against the built frame.")
        vertices, faces = [], []
        for i in range(49):
            point = start + run * (i / 48)
            base = reveal[i] - 0.01
            for depth, height in ((-.06, base), (.06, base), (.06, 3.70), (-.06, 3.70)):
                vertices.append(tuple(point + normal * depth + Vector((0, 0, height))))
            if i:
                k = 4 * i
                for j in range(4):
                    a, b = k + j, k + (j + 1) % 4
                    faces.append((a - 4, b - 4, b, a))
        faces.extend([(0, 1, 2, 3), tuple(reversed(range(k, k + 4)))])
        header = make("gym arch infill", "rock", vertices, faces)
        left = length * (5.2 - 3.725) / 3.7
        parts = windows(*glazing("gym upper", left, length, 0, 3.7, 5.75, bay=1.25))
        for obj in parts:
            for v in obj.data.vertices:
                u, depth, height = v.co
                v.co = start + along * u + normal * depth + Vector((0, 0, height))
            obj.data.update()
        # The cut removes pieces of the side walls along with the shelf.
        # Line the new returns from below the cut, clear of the track and
        # the opening to the living room. Close the void above the low lid.
        # The cliff mesh has tall triangular faces here. Cutting it by
        # centroid also opens a wedge down to the garden side of the jamb.
        north = box("gym north return", "rock", (11.19, -3.80, 0.85), (11.42, 1.42, 5.75))
        jamb = box("gym arch jamb", "rock", (10.995, -1.60, 0.0), (11.20, -1.37, 5.75))
        south = box("gym south return", "rock", (5.77, -5.28, 2.40), (6.005, -3.085, 5.75))
        pier = box("gym pier head", "rock", (5.10, -3.50, 2.10), (5.805, -3.09, 5.75))
        back = box("gym upper back", "rock", (6.0, -3.86, 3.70), (11.20, -3.725, 5.75))
        return [header, north, jamb, south, pier, back, *parts]

    def stratum():
        back = [(15.4, -9.5), (-12.9, -9.5)]  # the cave ceilings it replaces reached back to y -9
        plan = BROW_FRONT + back
        bed2 = [(x, y - 0.5) for x, y in BROW_FRONT] + back
        parts = [
            prism("brow cedar soffit", "cedar", plan, 5.75, 5.9),
            prism("brow bed", "rock", plan, 5.9, 7.3),
            prism("bed 2", "rock", bed2, 7.3, 8.4),
        ]
        parts += [box("north cheek", "rock", (12.6, -3.5, 2.4), (15.4, 1.6, 8.4))]
        parts += windows(*glazing("study glass", -12.45, -8.65, -0.82, 0.0, 5.75))
        parts += windows(*glazing("bedroom glass", -8.38, -5.3, -3.42, 1.5, 5.75))
        parts += windows(*glazing("living glass", -5.1, 5.1, -3.5, 0.0, 5.75))
        parts += gym_upper_light()
        parts += windows(*glazing("bar window", -10.24, -8.74, 10.34, 0.8, 1.84, frame=False))
        parts += bar_in_rock() + terrace_edges()
        return parts

    # 2. The lantern row. The cut stays rough; each room pushes one deep cedar frame out of it with glass at its
    # back. Five frames on the terrace line share one head height, z 3.2 (set by the north shelf at z 3.3 over the
    # gym); the bar's and the cold room's smaller frames sit lower at the two ends, and the supper gallery is an
    # open cedar frame on the bar. Between the frames the rock comes down to the terrace as piers of different
    # widths with stone seats at their feet; above them the rock rises without a fascia. Three glass and bronze
    # lanterns on the clifftop answer them (the review's move B wells: morning for the bed, midday for the
    # study, late afternoon for the gym).
    def cedar_frame(name, x0, x1, glass_y, z0, z1, proud, open_back=False, wall=0.32):
        y0, y1 = glass_y - 0.3, glass_y + proud
        parts = [
            box(name + " cheek s", "cedar", (x0, y0, z0), (x0 + wall, y1, z1)),
            box(name + " cheek n", "cedar", (x1 - wall, y0, z0), (x1, y1, z1)),
            box(name + " head", "cedar", (x0, y0, z1 - wall), (x1, y1, z1)),
            box(name + " sill", "cedar", (x0, y0, z0), (x1, y1, z0 + 0.12)),
        ]
        if not open_back:
            parts += windows(box(name + " glass", "glass", (x0 + wall, glass_y - 0.02, z0 + 0.12), (x1 - wall, glass_y + 0.02, z1 - wall)))
        return parts

    def wall_with_holes(name, x0, x1, y0, y1, z0, z1, holes):
        """A rock wall from x0 to x1 with rectangular holes (hx0, hx1, hz0, hz1), built from boxes."""
        parts, cursor = [], x0
        for i, (hx0, hx1, hz0, hz1) in enumerate(sorted(holes)):
            if hx0 > cursor:
                parts.append(box(f"{name} pier {i}", "rock", (cursor, y0, z0), (hx0, y1, z1)))
            if hz0 > z0:
                parts.append(box(f"{name} under {i}", "rock", (hx0, y0, z0), (hx1, y1, hz0)))
            parts.append(box(f"{name} over {i}", "rock", (hx0, y0, hz1), (hx1, y1, z1)))
            cursor = hx1
        if cursor < x1:
            parts.append(box(f"{name} pier end", "rock", (cursor, y0, z0), (x1, y1, z1)))
        return parts

    HEAD = 3.2
    FRAMES = {
        # name: (x0, x1, glass line y, sill z, head z, proud)
        "study": (-12.3, -8.8, -0.82, 0.0, HEAD, 0.9),
        "bedroom": (-8.1, -5.6, -3.42, 1.5, HEAD, 0.9),
        "kitchen": (-4.7, -1.5, -3.5, 0.0, HEAD, 0.9),
        "lounge": (0.4, 4.8, -3.5, 0.0, HEAD, 0.9),
        "gym": (6.1, 10.9, -1.5, 0.0, HEAD, 0.9),
        "bar": (-10.6, -8.7, 10.3, 0.6, 2.5, 0.7),
        "cold room": (12.95, 14.85, 7.02, 0.0, 2.4, 0.6),
    }

    def lantern():
        parts = []
        for name, (x0, x1, gy, z0, z1, proud) in FRAMES.items():
            parts += cedar_frame(name + " frame", x0, x1, gy, z0, z1, proud)
        parts += cedar_frame("supper gallery frame", -12.3, -7.2, 11.32, 3.06, 5.5, 0.6, open_back=True, wall=0.25)
        f = FRAMES
        parts += wall_with_holes("study wall", -12.6, -8.5, -0.95, -0.7, 0.0, 5.75, [(f["study"][0], f["study"][1], 0.0, HEAD)])
        parts += wall_with_holes("bedroom wall", -8.5, -5.2, -3.6, -3.3, 0.0, HEAD, [(f["bedroom"][0], f["bedroom"][1], 1.5, HEAD)])
        parts += wall_with_holes(
            "living wall", -5.2, 5.25, -3.7, -3.38, 0.0, HEAD, [(f["kitchen"][0], f["kitchen"][1], 0.0, HEAD), (f["lounge"][0], f["lounge"][1], 0.0, HEAD)]
        )
        parts += wall_with_holes("gym wall", 5.25, 11.2, -1.65, -1.4, 0.0, 3.3, [(f["gym"][0], f["gym"][1], 0.0, HEAD)])
        # Above the frame heads the rock rises in beds with no fascia: the first just proud of the frames' backs,
        # the second set back, the third a lip, then the clifftop.
        parts += strata("rock over the frames", -8.6, 5.3, HEAD, 6.1, -3.2, -4.4, seed=21, jog=0.3)
        parts += strata("rock over the rooms", -8.6, 5.3, 6.1, 8.4, -3.3, -9.0, seed=22, jog=0.4)
        parts += [
            # The rock between the frames: rough piers of different widths and depths, seats at their feet.
            box("pier between bed and kitchen", "rock", (-5.6, -3.4, 0.0), (-4.7, -2.2, 4.5)),
            box("pier between kitchen and lounge", "rock", (-1.5, -3.4, 0.0), (0.4, -1.9, 3.9)),
            box("pier between lounge and gym", "rock", (4.8, -3.4, 0.0), (6.1, -1.3, 3.3)),
            box("seat at kitchen pier", "rock", (-1.4, -1.9, 0.0), (0.3, -1.4, 0.45)),
            box("seat at gym pier", "rock", (4.9, -1.3, 0.0), (6.0, -0.8, 0.45)),
            box("seat at study", "rock", (-8.5, -0.7, 0.0), (-7.6, 0.6, 0.45)),
        ]
        for name, (cx, cy, z) in {"study": (-10.4, -5.0, 11.3), "bedroom": (-7.0, -6.0, 9.0), "gym": (8.6, -6.6, 8.1)}.items():
            parts += windows(box(f"{name} lantern glass", "glass", (cx - 0.6, cy - 0.6, z), (cx + 0.6, cy + 0.6, z + 0.8)))
            parts.append(box(f"{name} lantern lid", "bronze", (cx - 0.68, cy - 0.68, z + 0.8), (cx + 0.68, cy + 0.68, z + 0.88)))
        parts += bar_in_rock() + terrace_edges()
        return parts

    # 3. The wing. One thin plane flies from a rock fin between the supper terrace and the bath wing (x -8.45) to
    # the north shelf (x 7.6), whose underside it continues: z 3.6 under it, 0.45 m deep at its root, 0.06 m at its
    # sea edge (y 3.0, over half the pool). A slot 0.8 m wide runs between it and the back wall, so a line of sun
    # falls through it; the rock over each glass is cut back to a vertical face. It hangs from bronze rods
    # anchored in the rock over the glass, 2 m apart; no column stands on the terrace.
    WING = {"under": 3.6, "front": 3.0, "slot": 0.8, "root": 0.45, "edge": 0.06, "x0": -8.45, "x1": 7.6}

    def wing_profile(back_y):
        w = WING
        inner = back_y + w["slot"]
        k = (w["root"] - w["edge"]) / (w["front"] - (-3.5 + w["slot"]))
        top = lambda y: w["under"] + w["edge"] + (w["front"] - y) * k
        return [(inner, w["under"]), (w["front"], w["under"]), (w["front"], top(w["front"])), (inner, top(inner))]

    def wing():
        w = WING
        parts = [
            xprism("wing over bedroom and living", "cedar", wing_profile(-3.5), w["x0"], 5.3),
            xprism("wing over gym", "cedar", wing_profile(-1.5), 5.3, w["x1"]),
            box("wing root fin, cut rock", "rock", (-9.2, -1.6, 0.0), (-8.45, 3.2, 5.75)),
            # Over the glass the rock is cut back to one vertical face, 0.5 m thick where the rooms are high.
            box("rock face over living and bedroom", "rock", (-8.45, -4.0, w["under"]), (5.3, -3.5, 6.1)),
            box("rock face over gym", "rock", (5.3, -2.0, 3.0), (7.6, -1.5, 3.4)),
            box("wing edge", "bronze", (w["x0"], w["front"] - 0.02, w["under"] - 0.01), (w["x1"], w["front"] + 0.02, w["under"] + 0.07)),
        ]
        x = w["x0"] + 1.0
        while x < w["x1"] - 0.5:
            back = -3.5 if x < 5.3 else -1.5
            top = 6.4 if x < 5.3 else 4.6
            parts.append(box(f"wing rod {x:.1f}", "bronze", (x - 0.02, back - 0.05, 4.0), (x + 0.02, back + w["slot"] + 0.3, 4.04)))
            parts.append(box(f"wing hanger {x:.1f}", "bronze", (x - 0.02, back + 0.02, 4.0), (x + 0.02, back + 0.06, top)))
            x += 2.0
        parts += windows(*glazing("study glass", -12.45, -8.65, -0.82, 0.0, 5.75))
        parts += strata("rock over the rooms", -8.6, 5.3, 6.1, 8.4, -3.85, -9.0, seed=31, jog=0.3)
        parts += windows(*glazing("bedroom glass", -8.38, -5.3, -3.42, 1.5, w["under"]))
        parts += windows(*glazing("living glass", -5.1, 5.1, -3.5, 0.0, w["under"], bay=1.7))
        parts += windows(*glazing("gym glass", 6.0, 11.0, -1.5, 0.0, 3.0))
        parts += windows(*glazing("bar window", -10.24, -8.74, 10.34, 0.8, 1.84, frame=False))
        parts += bar_in_rock() + terrace_edges()
        return parts

    OPTION_PARTS = {
        "present": [],
        # Leave 250 mm between the top bed and the bedroom roof light at x = -7.60.
        "stratum": stratum() + south_canopy("cedar", z0=7.3, top_setback=1.35),
        "lantern": lantern() + south_canopy(),
        "wing": wing() + south_canopy(),
    }
    OPTION_HIDE = {"present": [], "stratum": list(COMMON_HIDE), "lantern": list(COMMON_HIDE), "wing": list(COMMON_HIDE)}

    # The high brow retains the built gym threshold and the curved bronze
    # reveal. The alternative roofs still show their original window studies.
    OPTION_HIDE["stratum"] = [o for o in OPTION_HIDE["stratum"] if not o.name.startswith((
        "core_gym_front_frame", "core_workout_garden_retracting_frames", "core_workout_garden_parked_glazing"
    ))]
    OPTION_HIDE["stratum"].extend(named("core_gym_front_header"))

    # The stratum cuts the north shelf (terrain faces over the lawn and the gym threshold, z 2.4 to 9.2) in a copy
    # of the terrain mesh; the original mesh is only hidden while the stratum is drawn.
    terrain = bpy.data.objects["core__golden coastal sandstone"]
    carved = terrain.copy()
    carved.data = terrain.data.copy()
    carved.name = "massing carved terrain"
    bm = bmesh.new()
    bm.from_mesh(carved.data)
    doomed = [f for f in bm.faces if 5.0 < f.calc_center_median().x < 12.6 and -3.45 < f.calc_center_median().y < 11.0 and 2.4 < f.calc_center_median().z < 9.2]
    LOG["carvedFaces"] = len(doomed)
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    bm.to_mesh(carved.data)
    bm.free()
    carved["massing"] = "terrain"
    OPTION_PARTS["stratum"].append(carved)
    OPTION_HIDE["stratum"].append(terrain)

    for state in STATES:
        LOG["hidden"][state] = sorted({o.name for o in OPTION_HIDE[state]})
        LOG["removedTris"][state] = sum(tris_of(o) for o in OPTION_HIDE[state] if o is not terrain)
        LOG["addedTris"][state] = sum(tris_of(o) for o in OPTION_PARTS[state] if o is not carved)
        LOG["added"][state] = len([o for o in OPTION_PARTS[state] if o is not carved])
    LOG["carvedTris"] = tris_of(terrain) - tris_of(carved)

    # A person 1.75 m tall on the terrace, for the section and the terrace view.
    FIGURE = [
        box("figure body", "figure", (2.6, -2.33, 0.0), (3.0, -2.07, 1.5)),
        box("figure head", "figure", (2.7, -2.3, 1.53), (2.9, -2.1, 1.75)),
    ]

    # -----------------------------------------------------------------------------------------------------------
    # Light: the real sun for La Jolla and a physical sky; dusk and night with the rooms lit.

    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            if any(d.type == backend for d in prefs.devices):
                break
        except TypeError:
            continue
    for device in prefs.devices:
        device.use = device.type != "CPU"
    LOG["devices"] = [f"{d.type} {d.name}" for d in prefs.devices if d.use]
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.samples = int(ARGS.get("samples", 48))
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 6
    scene.cycles.use_adaptive_sampling = True
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.resolution_percentage = int(ARGS.get("scale", 100))
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = ARGS.get("look", "AgX - Medium High Contrast")
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("massing sky")
    world.use_nodes = True
    wn = world.node_tree.nodes
    sky = wn.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    night_mix = wn.new("ShaderNodeMix")
    night_mix.data_type = "RGBA"
    night_mix.inputs[7].default_value = (0.0035, 0.0055, 0.012, 1)
    world.node_tree.links.new(sky.outputs[0], night_mix.inputs[6])
    world.node_tree.links.new(night_mix.outputs[2], wn["Background"].inputs[0])
    scene.world = world

    sun_data = bpy.data.lights.new("massing sun", "SUN")
    sun_data.angle = math.radians(0.53)
    sun_obj = bpy.data.objects.new("massing sun", sun_data)
    scene.collection.objects.link(sun_obj)

    def set_hour(key):
        label, y, m, d, minute, off = HOURS[key]
        north, up, east = sun_vector(y, m, d, minute, off)
        to_sun = Vector((north, -east, up)).normalized()
        sun_obj.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()
        sky.sun_elevation = math.asin(max(-1.0, min(1.0, up)))
        sky.sun_rotation = math.atan2(-to_sun.x, to_sun.y) % (2 * math.pi)
        bg = wn["Background"].inputs["Strength"]
        night_mix.inputs[0].default_value = 1.0 if key == "night" else 0.0
        if key == "day":
            sun_obj.hide_render = False
            sun_data.energy = float(ARGS.get("sun", 3.2))
            bg.default_value = float(ARGS.get("skyday", 0.1))
            scene.view_settings.exposure = float(ARGS.get("expday", -1.0))
        elif key == "dusk":
            sun_obj.hide_render = True
            bg.default_value = float(ARGS.get("skydusk", 1.0))
            scene.view_settings.exposure = float(ARGS.get("expdusk", 1.2))
        else:
            sun_obj.hide_render = True
            sky.sun_elevation = math.radians(-14)
            bg.default_value = float(ARGS.get("skynight", 1.0))
            scene.view_settings.exposure = float(ARGS.get("expnight", 0.6))
        return label

    ORIGINAL = {}

    def set_lit(state, on):
        targets = list(WINDOWS_NOW) + GYM_OPENING_NOW if state == "present" else [o for o in OPTION_PARTS[state] if o.get("window")]
        for obj in targets:
            if obj.name not in ORIGINAL:
                ORIGINAL[obj.name] = [s.material for s in obj.material_slots]
            for i, slot in enumerate(obj.material_slots):
                slot.material = MAT["lit"] if on else ORIGINAL[obj.name][i]
        for obj in GYM_OPENING_NOW:
            obj.hide_render = not (state == "present" and on)
        MAT["lit"].node_tree.nodes["Emission"].inputs["Strength"].default_value = float(ARGS.get("glow", 0.6))

    # -----------------------------------------------------------------------------------------------------------
    # Cameras.

    cam_data = bpy.data.cameras.new("massing camera")
    camera = bpy.data.objects.new("massing camera", cam_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    cam_data.sensor_fit = "VERTICAL"

    VIEWS = {
        # From the sea, straight on, from a boat's deck about 2.5 m over the water, 78 m out.
        "sea": {"eye": (0.6, 78.0, -4.95), "target": (0.6, 0.0, 1.6), "fov": 18.5},
        # From the sea, three-quarter from the north, a little above.
        "north": {"eye": (20.0, 72.0, 10.0), "target": (-1.0, 1.0, 2.2), "fov": 22.0},
        # On the lawn's edge at standing eye height, looking south along the front.
        "terrace": {"eye": (7.6, 3.4, 1.6), "target": (-12.0, 0.4, 2.3), "fov": 52.0},
    }
    SECTION = {"x": 2.2, "centreY": 2.0, "centreZ": 1.8, "width": 34.0, "depth": 3.2}

    def aim(spec):
        cam_data.type = "PERSP"
        cam_data.sensor_fit = "VERTICAL"
        cam_data.clip_start = 0.1
        cam_data.clip_end = 2000
        camera.location = spec["eye"]
        camera.rotation_euler = (Vector(spec["target"]) - Vector(spec["eye"])).to_track_quat("-Z", "Y").to_euler()
        cam_data.angle_y = math.radians(spec["fov"])

    def render(path):
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        print("RENDERED", path, flush=True)

    want_states = [s for s in ARGS.get("states", ",".join(STATES)).split(",") if s]
    want_views = [v for v in ARGS.get("views", "sea-day,sea-dusk,sea-night,north,terrace,section").split(",") if v]

    def show(state):
        for other in STATES:
            for obj in OPTION_PARTS[other]:
                if obj.name in scene.collection.objects:
                    scene.collection.objects.unlink(obj)
            for obj in OPTION_HIDE[other]:
                obj.hide_render = False
        for obj in OPTION_HIDE[state]:
            obj.hide_render = True
        for obj in OPTION_PARTS[state]:
            scene.collection.objects.link(obj)

    for obj in FIGURE + GYM_OPENING_NOW:
        scene.collection.objects.link(obj)
    for obj in GYM_OPENING_NOW:
        obj.hide_render = True
    LOG["hours"] = {k: v[0] for k, v in HOURS.items()}

    HEADS = {"present": 6.0, "stratum": 5.75, "lantern": 2.88, "wing": 3.6}

    def find_edge(state):
        """The seaward edge of whatever covers the terrace on the section line: cast up from z 0.3 at x = SECTION x,
        stepping landward from y 14; the first y with cover above z 2.5 (and below 12) that holds for 0.5 m is the
        edge. Objects hidden from render are passed through."""
        depsgraph = bpy.context.evaluated_depsgraph_get()
        depsgraph.update()

        def cover(y):
            origin = Vector((SECTION["x"], y, 0.3))
            for _ in range(40):
                hit, loc, _n, _i, obj, _m = scene.ray_cast(depsgraph, origin, Vector((0, 0, 1)))
                if not hit:
                    return None
                if obj.hide_render or loc.z <= 2.5 or obj is sea:
                    origin = loc + Vector((0, 0, 0.002))
                    continue
                return loc.z if loc.z < 12.0 else None
            return None

        y = 14.0
        while y > -6.0:
            z = cover(y)
            if z is not None and all(cover(y - d) is not None for d in (0.25, 0.5)):
                return {"y": round(y, 2), "z": round(z, 2), "glass": -3.5, "head": HEADS[state]}
            y -= 0.05
        return None

    LOG["edges"] = {}
    for state in want_states:
        show(state)
        LOG["edges"][state] = find_edge(state)
        print("EDGE", state, LOG["edges"][state], flush=True)
        for view in [v for v in want_views if v != "section"]:
            name, _, hour = view.partition("-")
            hour = hour or "day"
            aim(VIEWS[name])
            set_hour(hour)
            set_lit(state, hour != "day")
            for obj in FIGURE:
                obj.hide_render = name != "terrace"
            render(OUT / f"{state}-{view}.png")
            set_lit(state, False)

    # -----------------------------------------------------------------------------------------------------------
    # Sections: a slice 3.2 m deep behind a cut at x 2.2 (through the lounge, the pool and the terrace),
    # seen from the south with the sea on the left. The existing house is drawn in one pale clay, the faces the
    # cut opens read dark, the new volumes keep their tones. The sun's rays are drawn on in sheet mode.
    def backface_dark(mat, cut_rgb=(0.17, 0.15, 0.14), far=53.2):
        """Inside faces (the cut) read as poche; front faces farther than the slice read as white paper."""
        tree = mat.node_tree
        geo = tree.nodes.new("ShaderNodeNewGeometry")
        path = tree.nodes.new("ShaderNodeLightPath")
        beyond = tree.nodes.new("ShaderNodeMath")
        beyond.operation = "GREATER_THAN"
        beyond.inputs[1].default_value = far
        dark = tree.nodes.new("ShaderNodeEmission")
        dark.inputs["Color"].default_value = (*cut_rgb, 1)
        paper = tree.nodes.new("ShaderNodeEmission")
        paper.inputs["Color"].default_value = (1, 1, 1, 1)
        mix_far = tree.nodes.new("ShaderNodeMixShader")
        mix = tree.nodes.new("ShaderNodeMixShader")
        out_node = tree.nodes["Material Output"]
        surface = out_node.inputs[0].links[0].from_socket
        tree.links.new(path.outputs["Ray Length"], beyond.inputs[0])
        tree.links.new(beyond.outputs[0], mix_far.inputs[0])
        tree.links.new(surface, mix_far.inputs[1])
        tree.links.new(paper.outputs[0], mix_far.inputs[2])
        tree.links.new(geo.outputs["Backfacing"], mix.inputs[0])
        tree.links.new(mix_far.outputs[0], mix.inputs[1])
        tree.links.new(dark.outputs[0], mix.inputs[2])
        tree.links.new(mix.outputs[0], out_node.inputs[0])

    if "section" in want_views:
        clay = flat("section clay", (0.86, 0.85, 0.82), 1.0)
        backface_dark(clay, far=SECTION["depth"])
        clay_open = flat("section clay, open surfaces", (0.86, 0.85, 0.82), 1.0)
        backface_dark(clay_open, cut_rgb=(0.86, 0.85, 0.82), far=SECTION["depth"])
        cut_tones = {"cedar": (0.30, 0.14, 0.06), "bronze": (0.05, 0.04, 0.03), "glass": (0.05, 0.07, 0.09), "figure": (0.12, 0.12, 0.13), "edge": (0.45, 0.55, 0.6)}
        for key, mat in MAT.items():
            if key != "lit":
                backface_dark(mat, cut_tones.get(key, (0.42, 0.33, 0.22)), far=SECTION["depth"])
        def solid(obj):
            return obj.get("closedSolid") or obj.get("caveRoof") or obj.name.startswith(("core__golden", "coast_shared_golden"))

        for obj in list(bpy.data.objects):
            if obj.type == "MESH" and not obj.get("massing") and obj is not sea:
                if solid(obj) and not obj.name.startswith(("core__golden", "coast_shared_golden")):
                    obj.data = obj.data.copy()
                    bm = bmesh.new()
                    bm.from_mesh(obj.data)
                    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                    bm.to_mesh(obj.data)
                    bm.free()
                for slot in obj.material_slots:
                    slot.material = clay if solid(obj) else clay_open
        for obj in OPTION_PARTS["stratum"]:
            if obj is carved:
                for slot in obj.material_slots:
                    slot.material = clay
        sun_obj.hide_render = True
        sea.hide_render = True
        world.node_tree.links.remove(wn["Background"].inputs[0].links[0])
        wn["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
        wn["Background"].inputs["Strength"].default_value = 1.0
        scene.view_settings.view_transform = "Standard"
        scene.view_settings.exposure = 0.0
        scene.cycles.samples = max(24, int(ARGS.get("samples", 48)) // 2)
        cam_data.type = "ORTHO"
        cam_data.sensor_fit = "HORIZONTAL"
        cam_data.ortho_scale = SECTION["width"]
        camera.location = (SECTION["x"] - 50.0, SECTION["centreY"], SECTION["centreZ"])
        camera.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
        cam_data.clip_start = 50.0
        cam_data.clip_end = 400.0
        for obj in FIGURE:
            obj.hide_render = False
        LOG["section"] = dict(SECTION, px=[scene.render.resolution_x, scene.render.resolution_y])
        OPTION_PARTS["stratum"].remove(carved)
        OPTION_HIDE["stratum"].remove(terrain)
        # Caps: where the cut passes through a new solid, a flat face of its cut tone just behind the cut plane,
        # so that the old cliff's faces lying inside a new rock volume cannot show through it as paper.
        cap_mats = {}

        def cap_material(kind):
            if kind not in cap_mats:
                m = bpy.data.materials.new(f"section cap {kind}")
                m.use_nodes = True
                nt = m.node_tree
                nt.nodes.clear()
                em = nt.nodes.new("ShaderNodeEmission")
                em.inputs["Color"].default_value = (*cut_tones.get(kind, (0.42, 0.33, 0.22)), 1)
                out = nt.nodes.new("ShaderNodeOutputMaterial")
                nt.links.new(em.outputs[0], out.inputs[0])
                cap_mats[kind] = m
            return cap_mats[kind]

        def caps(state):
            plane_x = SECTION["x"] + 0.004
            made = []
            for obj in OPTION_PARTS[state]:
                kind = obj.get("massing", "")
                if obj is carved or kind not in ("rock", "rock_b", "rock_c", "cedar"):
                    continue
                xs = [(obj.matrix_world @ v.co).x for v in obj.data.vertices]
                if not xs or min(xs) >= plane_x or max(xs) <= plane_x:
                    continue
                bm = bmesh.new()
                bm.from_mesh(obj.data)
                bm.transform(obj.matrix_world)
                geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(plane_x, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
                bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
                off = [f for f in bm.faces if any(abs(v.co.x - plane_x) > 1e-3 for v in f.verts)]
                bmesh.ops.delete(bm, geom=off, context="FACES")
                if not bm.faces:
                    bm.free()
                    continue
                mesh = bpy.data.meshes.new(f"cap {obj.name}")
                bm.to_mesh(mesh)
                bm.free()
                mesh.materials.append(cap_material(kind))
                cap = bpy.data.objects.new(f"cap {obj.name}", mesh)
                scene.collection.objects.link(cap)
                made.append(cap)
            return made

        for state in want_states:
            show(state)
            made = caps(state)
            LOG.setdefault("caps", {})[state] = len(made)
            render(OUT / f"{state}-section.png")
            for cap in made:
                scene.collection.objects.unlink(cap)

    LOG["wing"] = WING
    LOG["frames"] = FRAMES
    (OUT / "massings.json").write_text(json.dumps(LOG, indent=1))
    print("DONE", OUT, flush=True)


# ---------------------------------------------------------------------------------------------------------------
# Sheet mode (plain Python with Pillow): one sheet per option and one comparison sheet, 1600 px wide WebP.

SUBTITLES = {
    "stratum": "One level brow of rock at 5.75 m, lined in cedar underneath; all the glass stands back in its shade.",
    "lantern": "The cut stays rough; each room pushes one deep cedar frame out of the rock, glass at its back.",
    "wing": "One thin cedar plane flies from rock to rock at 3.6 m, with a slot of sky between it and the back wall.",
}


def shade_rays(log, state):
    """Section rays through the edge of whatever covers the terrace, for the hours in SECTION_RAYS."""
    edge = log.get("edges", {}).get(state)
    rays = []
    if not edge:
        return rays
    ey, ez, glass_y, head = edge["y"], edge["z"], edge["glass"], edge["head"]
    for label, (y, m, d), minute, off, style in SECTION_RAYS:
        west, up = profile(sun_vector(y, m, d, minute, off))
        ray = {"label": label, "style": style, "west": west, "up": up}
        if west > 1e-6:
            sun_on_glass = ez - (ey - glass_y) * up / west
            floor_y = ey - ez * west / up
            ray["sunlitGlassBelow"] = round(max(0.0, min(head, sun_on_glass)), 2)
            ray["sunReachesFloorY"] = round(floor_y, 2)
        else:
            ray["fromLand"] = True
            ray["shadeSeawardTo"] = round(ey - ez * west / up, 2)
        rays.append(ray)
    return rays


def slot_band(log):
    """Where the wing's line of sun falls (section through the living room), for the hours the document asks."""
    w = log["wing"]
    wall, inner, under = -3.5, -3.5 + w["slot"], w["under"]
    top_root = under + w["root"]
    cliff_edge = (wall, 7.4)  # the cut face over the glass rises to about z 7.4 before the clifftop
    out = []
    for season, (y, m, d), off in (("December 21", (2026, 12, 21), -8), ("June 21", (2026, 6, 21), -7)):
        for hour in (9, 12, 15, 17):
            north, up, east = sun_vector(y, m, d, hour * 60, off)
            west, upn = profile((north, up, east))
            entry = {"season": season, "hour": hour, "altitude": round(math.degrees(math.asin(up)), 1)}
            if up <= 0:
                entry["where"] = "the sun has set"
            elif west > 0:
                # From the sea: the light that passes the plane's inner bottom corner lands lowest.
                t = math.tan(math.atan2(upn, west))
                low = under - (inner - wall) * t
                if low >= 0:
                    entry["where"] = f"a band on the back wall's glass from {low:.1f} m to {under:.1f} m, then on into the room"
                else:
                    floor_y = inner - under / t
                    entry["where"] = f"a band on the floor between the glass and {wall - floor_y:+.2f} m from it (seaward)"
            else:
                # From the land: light must clear the cut face's top edge to reach the slot.
                t = math.tan(math.atan2(upn, -west))
                reach = cliff_edge[0] + (cliff_edge[1] - top_root) / t
                if reach >= inner:
                    entry["where"] = "the slot is in the cliff's own shadow"
                else:
                    floor_y = reach + top_root / t
                    entry["where"] = f"a thin band on the terrace floor about {floor_y - wall:.1f} m in front of the glass"
            out.append(entry)
    return out


def make_sheets():
    from PIL import Image, ImageDraw, ImageFont

    docs = Path(ARGS.get("docs", "docs/images"))
    docs = docs if docs.is_absolute() else ROOT / docs
    docs.mkdir(parents=True, exist_ok=True)
    log = json.loads((OUT / "massings.json").read_text())
    W = 1600

    def font(size, bold=False):
        for name in (("arialbd.ttf" if bold else "arial.ttf"), "DejaVuSans.ttf"):
            try:
                return ImageFont.truetype(name, size)
            except OSError:
                continue
        return ImageFont.load_default()

    F_TITLE, F_SUB, F_LABEL = font(26, True), font(16), font(15)

    def tile(name, w, h):
        im = Image.open(OUT / name).convert("RGB")
        return im.resize((w, h), Image.LANCZOS)

    def label(draw, xy, text):
        x, y = xy
        box = draw.textbbox((x + 6, y + 4), text, font=F_LABEL)
        draw.rectangle((x, y, box[2] + 6, box[3] + 5), fill=(24, 22, 20))
        draw.text((x + 6, y + 4), text, font=F_LABEL, fill=(245, 240, 232))

    def section_tile(state, w, h):
        im = tile(f"{state}-section.png", w, h)
        sec = log["section"]
        ppm = w / sec["width"]
        to_px = lambda y, z: (w / 2 + (sec["centreY"] - y) * ppm, h / 2 - (z - sec["centreZ"]) * ppm)
        draw = ImageDraw.Draw(im)
        edge = log.get("edges", {}).get(state)
        colours = {"21 Dec noon": (200, 70, 30), "21 Jun noon": (220, 150, 20), "21 Dec 3 pm": (200, 70, 30), "21 Jun 5 pm": (220, 150, 20)}
        notes = []
        if edge:
            for ray in shade_rays(log, state):
                ey, ez = edge["y"], edge["z"]
                west, up = ray["west"], ray["up"]
                # Up toward the sun to the frame's top, down to the floor or the glass.
                t_up = (sec["centreZ"] + sec["width"] * h / w / 2 - ez) / up
                p0 = (ey + west * t_up, ez + up * t_up)
                if west > 0 and ray["sunlitGlassBelow"] > 0:
                    p1 = (edge["glass"], ray["sunlitGlassBelow"])
                else:
                    p1 = (ey - west * ez / up, 0.0)
                a, b = to_px(*p0), to_px(*p1)
                colour = colours[ray["label"]]
                if ray["style"] == "dash":
                    n = 24
                    for i in range(0, n, 2):
                        draw.line([(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n), (a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n)], fill=colour, width=2)
                else:
                    draw.line([a, b], fill=colour, width=2)
                draw.ellipse((b[0] - 4, b[1] - 4, b[0] + 4, b[1] + 4), outline=colour, width=2)
                if west > 0:
                    lit = ray["sunlitGlassBelow"]
                    notes.append((colour, f"{ray['label']}: " + (f"sun on the glass up to {lit:.1f} m" if lit > 0 else f"glass in shade; sun stops {ray['sunReachesFloorY'] - edge['glass']:.1f} m out")))
                else:
                    notes.append((colour, f"{ray['label']}: sun from the land side, glass in shade"))
            ex, ez_ = to_px(edge["y"], edge["z"])
            draw.ellipse((ex - 5, ez_ - 5, ex + 5, ez_ + 5), fill=(30, 30, 30))
        # Scale bar, 5 m, and the person's height noted.
        x0, y0 = 20, h - 26
        draw.line([(x0, y0), (x0 + 5 * ppm, y0)], fill=(30, 30, 30), width=3)
        draw.text((x0 + 5 * ppm + 8, y0 - 9), "5 m", font=F_LABEL, fill=(30, 30, 30))
        ty = 40
        for colour, text in notes if w >= 600 else []:
            draw.line([(14, ty + 8), (44, ty + 8)], fill=colour, width=3)
            draw.text((50, ty), text, font=F_LABEL, fill=(40, 36, 32))
            ty += 20
        return im

    written = []
    for state in ("stratum", "lantern", "wing"):
        header = 70
        sheet = Image.new("RGB", (W, header + 675 + 450 + 300), (244, 240, 233))
        d = ImageDraw.Draw(sheet)
        d.text((20, 12), TITLES[state], font=F_TITLE, fill=(30, 28, 26))
        d.text((20, 44), SUBTITLES[state], font=F_SUB, fill=(70, 64, 58))
        y = header
        sheet.paste(tile("present-sea-day.png", 400, 225), (0, y))
        sheet.paste(tile("present-sea-night.png", 400, 225), (0, y + 225))
        sheet.paste(section_tile("present", 400, 225), (0, y + 450))
        sheet.paste(tile(f"{state}-sea-day.png", 1200, 675), (400, y))
        label(d, (0, y), "now: from the sea, 3 pm")
        label(d, (0, y + 225), "now: 9 pm")
        label(d, (0, y + 450), "now: section")
        label(d, (400, y), f"{TITLES[state][3:]}: from a boat, 78 m out, 7 December 3 pm")
        y += 675
        sheet.paste(tile(f"{state}-sea-night.png", 800, 450), (0, y))
        sheet.paste(section_tile(state, 800, 450), (800, y))
        label(d, (0, y), "9 pm, the rooms lit")
        label(d, (800, y), "section through the lounge and the pool, a person 1.75 m tall; sun at noon and late afternoon")
        y += 450
        for i, (view, text) in enumerate((("north", "from the sea, three-quarter from the north"), ("sea-dusk", "4:55 pm, twelve minutes after sunset"), ("terrace", "on the terrace at eye height, looking south"))):
            sheet.paste(tile(f"{state}-{view}.png", 534 if i < 2 else 532, 300), (i * 534, y))
            label(d, (i * 534, y), text)
        path = docs / f"sea-front-massing-{state}-2026-12-07.webp"
        save_webp(sheet, path)
        written.append(path)

    # The comparison: the straight-on view of all four, day over night.
    header = 44
    sheet = Image.new("RGB", (W, header + 225 * 2), (244, 240, 233))
    d = ImageDraw.Draw(sheet)
    for i, state in enumerate(STATES):
        d.text((i * 400 + 12, 12), TITLES[state], font=F_SUB, fill=(30, 28, 26))
        sheet.paste(tile(f"{state}-sea-day.png", 400, 225), (i * 400, header))
        sheet.paste(tile(f"{state}-sea-night.png", 400, 225), (i * 400, header + 225))
    path = docs / "sea-front-massing-compared-2026-12-07.webp"
    save_webp(sheet, path)
    written.append(path)
    (OUT / "sheet-notes.json").write_text(json.dumps({"rays": {s: shade_rays(log, s) for s in STATES}, "slot": slot_band(log)}, indent=1))
    print("SHEETS", *written, sep="\n")


def save_webp(image, path, limit=150 * 1024):
    for quality in (86, 80, 74, 68, 62, 56, 50):
        image.save(path, "WEBP", quality=quality, method=6)
        if path.stat().st_size <= limit:
            break
    print(path.name, image.size, path.stat().st_size, "bytes, quality", quality)


if "--sheets" in sys.argv:
    make_sheets()
