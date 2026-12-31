"""Two legs under the 43-inch screen, a matching stand for the smaller one, and a second laptop.

Blender 4.5.9 on the retained house. Run:

    blender -b --factory-startup --python-exit-code 1 artwork/coastal-home/coastal-home.blend \
        --python fit.py -- <output folder>

Writes <output folder>/fit.blend and a receipt. Nothing else in the house moves. Native axes: X north,
Y toward the sea, Z up. Sirui sits at (-10.76, -4.85) and faces -X. Sizes are the makers' published ones
in metres: the 43-inch Samsung M7 (965.5 x 559.8 x 25.7 mm), a 31.5-inch 16:9 LG, the LG gram Pro 17
(378.5 x 264.2 mm) and the 14-inch MacBook Pro (312.6 x 221.2 x 15.5 mm).
"""

import hashlib
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

OUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
assert bpy.app.version == (4, 5, 9), bpy.app.version

DESK = 0.88
EYE = Vector((-10.81, -4.85, 1.23))
UP = Vector((0, 0, 1))
DEVICE, GLASS, GRAM = "matte black device", "monitor screen glass", "black magnesium laptop"
MACBOOK = "space black aluminium"
CODE = ("screen code light", "screen code warm light", "screen code blue light")

# Every new part, by material. Each entry is one bmesh in world coordinates.
parts = {}


def bm(name):
    return parts.setdefault(name, bmesh.new())


class Frame:
    """A flat working plane: u to the viewer's right, v up the plane, n toward the viewer."""

    def __init__(self, origin, n, v=UP):
        self.o, self.n, self.v = Vector(origin), Vector(n).normalized(), Vector(v).normalized()
        self.u = self.v.cross(self.n)

    def __call__(self, u, v, n=0.0):
        return self.o + self.u * u + self.v * v + self.n * n


def rounded(w, h, r, steps=3, at=(0, 0)):
    """A rounded rectangle, counterclockwise from the viewer's side."""
    points = []
    for sx, sy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(steps + 1):
            a = math.radians(start + 90 * k / steps)
            points.append((at[0] + sx * (w / 2 - r) + r * math.cos(a), at[1] + sy * (h / 2 - r) + r * math.sin(a)))
    return points


def loft(mesh, rings):
    """Quads between equal closed loops of points; returns the loops' vertices."""
    loops = [[mesh.verts.new(p) for p in ring] for ring in rings]
    for a, b in zip(loops, loops[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            mesh.faces.new((a[j], a[i], b[i], b[j]))
    return loops


def sheet(mesh, frame, outline, n, holes=()):
    """A flat face with openings, facing the viewer."""
    loops = [outline, *holes]
    flat = [p for loop in loops for p in loop]
    verts = [mesh.verts.new(frame(u, v, n)) for u, v in flat]
    for tri in tessellate_polygon([[Vector((u, v, 0)) for u, v in loop] for loop in loops]):
        a, b, c = (Vector(flat[i]) for i in tri)
        if (b - a).cross(c - a) < 0:
            tri = tri[::-1]
        if abs((b - a).cross(c - a)) > 1e-10:
            mesh.faces.new([verts[i] for i in tri])
    return verts


def rectangle(w, h, at=(0, 0)):
    x, y = at
    return [(x + w / 2, y + h / 2), (x - w / 2, y + h / 2), (x - w / 2, y - h / 2), (x + w / 2, y - h / 2)]


# -- The screens -----------------------------------------------------------------------------------------------------


def screen(frame, w, h, view, chin, edge, belly, inset, drop):
    """A thin slab whose back swells smoothly toward the middle. frame's origin is the middle of the front face.

    view is the picture's size. chin lifts it off the middle, for the deeper lower edge."""
    body = bm(DEVICE)
    steps = 4
    face = rounded(w - 0.0024, h - 0.0024, 0.006, steps)
    rings = [
        [frame(u, v) for u, v in face],
        [frame(u, v, -0.0012) for u, v in rounded(w, h, 0.0072, steps)],
        [frame(u, v, -edge + 0.0014) for u, v in rounded(w, h, 0.0072, steps)],
        [frame(u, v, -edge) for u, v in rounded(w - 0.0028, h - 0.0028, 0.006, steps)],
    ]
    levels = 7
    for k in range(1, levels + 1):
        t = k / levels
        rise = t * t * t * (t * (6 * t - 15) + 10)
        d = 0.0014 + inset * t
        rings.append([frame(u, v - drop * t, -edge - belly * rise) for u, v in rounded(w - 2 * d, h - 2 * d, 0.006 + 0.06 * t, steps)])
    loops = loft(body, rings)
    body.faces.new(loops[-1][::-1])
    # The bezel stops where the glass begins, so the two never share a plane.
    sheet(body, frame, face, 0.0, [rectangle(*view, (0, chin))])
    sheet(bm(GLASS), frame, rectangle(*view, (0, chin)), -0.0007)
    return Frame(frame(0, chin, -0.0007), frame.n, frame.v)


def leg(frame, front, back, height, width):
    """One slender foot: an upside-down Y drawn from the side and given a width. frame stands on the desk, n forward."""
    body = bm(DEVICE)
    stem, tip, n = 0.0052, 0.0062, 9

    def over(s):
        return tip + (height - tip) * (1 - s) ** 2.7

    def under(s):
        return max(0.0, min(over(s) - 0.0062 - 0.006 * (1 - s), height * 0.62))

    def arm(reach, s):
        return stem + (reach - stem) * s

    side = [(front - 0.0018, 0.0), (front, 0.0019), (front - 0.0006, tip - 0.0009)]
    side += [(arm(front, 1 - k / n), over(1 - k / n)) for k in range(1, n + 1)]
    side += [(-arm(back, k / n), over(k / n)) for k in range(0, n)]
    side += [(-back + 0.0006, tip - 0.0009), (-back, 0.0019), (-back + 0.0018, 0.0)]
    # Flat pads, then the arch between them.
    pad = 0.86
    side += [(-arm(back, s), under(s)) for s in (pad, 0.7, 0.52, 0.36, 0.22, 0.1)]
    side += [(arm(front, s), under(s)) for s in (0.1, 0.22, 0.36, 0.52, 0.7, pad)]
    points = [Vector(p) for p in side]
    size = len(points)
    area = sum(points[i].cross(points[(i + 1) % size]) for i in range(size)) / 2
    if area < 0:
        points.reverse()
    chamfer = 0.0016
    inner = []
    for i, p in enumerate(points):
        a, b = (p - points[i - 1]).normalized(), (points[(i + 1) % size] - p).normalized()
        normal = Vector((-(a + b).y, (a + b).x)).normalized()
        inner.append(p + normal * chamfer / max(0.5, normal.dot(Vector((-a.y, a.x)))))
    # The leg's own axes: forward (n), up (v), across (u).
    rings = []
    for u, loop in ((-width / 2, inner), (-width / 2 + chamfer, points), (width / 2 - chamfer, points), (width / 2, inner)):
        rings.append([frame(u, p.y, p.x) for p in loop])
    loops = loft(body, rings)
    body.faces.new(loops[0])
    body.faces.new(loops[-1][::-1])


def stand(frame, height, hub):
    """One slim stem that flares into a low oval foot, for the screen that turns. frame stands on the desk."""
    body, steps = bm(DEVICE), 20
    sections = (
        (0.0, 0.1155, 0.0875),
        (0.0016, 0.118, 0.09),
        (0.0052, 0.118, 0.09),
        (0.0068, 0.1155, 0.0875),
        (0.0082, 0.088, 0.064),
        (0.0115, 0.048, 0.034),
        (0.0205, 0.0285, 0.0175),
        (0.044, 0.0205, 0.0105),
        (0.1, 0.0185, 0.0085),
        (height - 0.006, 0.0175, 0.008),
        (height, 0.013, 0.005),
    )
    rings = [
        [frame(a * math.cos(math.tau * k / steps), z, b * math.sin(math.tau * k / steps)) for k in range(steps)] for z, a, b in sections
    ]
    loops = loft(body, rings)
    body.faces.new(loops[0])
    body.faces.new(loops[-1][::-1])
    # A short round neck from the stem to the back of the panel.
    z, reach = hub
    rings = [
        [frame(0.024 * math.cos(math.tau * k / 14), z + 0.024 * math.sin(math.tau * k / 14), n) for k in range(14)] for n in (0.004, reach)
    ]
    loft(body, rings[::-1])


def strips(frame, w, h, lines, seed=0):
    """Plain coloured lines for a drawing style or a browser that can't draw the editor."""
    for k in range(lines):
        depth = (k * 7 + seed) % 5
        length = (0.18 + 0.27 * ((k * 37 + seed) % 11) / 10) * w
        left = -w / 2 + 0.06 * w + depth * 0.025 * w
        v = h / 2 - 0.06 * h - k * (h * 0.86 / lines)
        name = CODE[0] if k % 3 else (CODE[1] if k % 2 else CODE[2])
        sheet(bm(name), frame, rectangle(length, h * 0.0125 * 22 / max(lines, 12), (left + length / 2, v)), 0.0021)


# -- The laptops -----------------------------------------------------------------------------------------------------

# Key rows from the back, as (depth in rows, widths in key units).
ANSI = (
    (1, [1.5] + [1] * 13),
    (1, [1] * 13 + [1.5]),
    (1, [1.5] + [1] * 13),
    (1, [1.75] + [1] * 11 + [1.75]),
    (1, [2.25] + [1] * 10 + [2.25]),
    (1, [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1]),
)
WIDE = (
    (0.62, [1] * 15 + [1] * 4),
    (1, [1] * 13 + [2] + [1] * 4),
    (1, [1.5] + [1] * 12 + [1.5] + [1] * 4),
    (1, [1.75] + [1] * 11 + [2.25] + [1] * 4),
    (1, [2.25] + [1] * 10 + [2.75] + [1] * 4),
    (1, [1.25, 1.25, 1.25, 1.25, 6, 1, 1, 1, 1] + [2, 1, 1]),
)


def laptop(material, at, spec):
    face = Vector((EYE.x - at[0], EYE.y - at[1], 0)).normalized()
    w, d, base, lid, r = (spec[k] for k in ("width", "depth", "base", "lid", "corner"))
    deck = Frame((*at, DESK + 0.0012 + base), UP, -face)
    metal, black, steps = bm(material), bm(DEVICE), 3

    def ring(inset, below):
        return [deck(u, v, -below) for u, v in rounded(w - 2 * inset, d - 2 * inset, max(0.002, r - inset), steps)]

    # The base: a soft lower edge, straight sides, a fine chamfer round the deck.
    loops = loft(metal, [ring(0.0009, 0), ring(0, 0.0009), ring(0, base * 0.55), ring(0.0021, base * 0.88), ring(0.0062, base)])
    metal.faces.new(loops[-1][::-1])
    keys, pad = spec["keys"], spec["pad"]
    sheet(metal, deck, rounded(w - 0.0018, d - 0.0018, r - 0.0009, steps), 0, [rectangle(*keys), rectangle(*pad)])
    # The keyboard and the trackpad sit in openings, so no two surfaces share a plane. What shows round them is a
    # plate inside the base, wide enough that no view past an edge finds the desk below.
    rear, front = d / 2 - 0.006, 0.006 - d / 2
    split = (keys[2][1] - keys[1] / 2 + pad[2][1] + pad[1] / 2) / 2
    for floor, high, low in ((bm(spec["seams"]), rear, split), (black, split, front)):
        sheet(floor, deck, rectangle(w - 0.012, high - low, (0, (high + low) / 2)), -0.0021)
    sheet(metal, deck, rounded(pad[0] - 0.0016, pad[1] - 0.0016, 0.0035, 2, pad[2]), -0.0005)
    rows, caps = spec["rows"], bm(spec["caps"])
    unit = (keys[0] - 0.003) / max(sum(widths) for _, widths in rows)
    row = (keys[1] - 0.003) / sum(depth for depth, _ in rows)
    v = keys[2][1] + keys[1] / 2 - 0.0015
    gap = spec["gap"]
    for depth, widths in rows:
        u = keys[2][0] - keys[0] / 2 + 0.0015
        for width in widths:
            sheet(caps, deck, rectangle(width * unit - gap, depth * row - gap, (u + width * unit / 2, v - depth * row / 2)), -0.0006)
            u += width * unit
        v -= depth * row
    # Two low rubber runners, a shadow's width above the marble.
    for side in (-1, 1):
        foot = Frame(deck(0, side * (d / 2 - 0.022), -base), UP, -face)
        loft(black, [[foot(u, v, n) for u, v in rounded(w * 0.8, 0.008, 0.0035, 2)] for n in (0.0002, -0.0012)])
        sheet(black, Frame(foot(0, 0, -0.0012), -UP, -face), rounded(w * 0.8, 0.008, 0.0035, 2), 0)

    # The lid, hinged just behind the deck and leaning back.
    lean = math.radians(spec["lean"])
    normal = face * math.cos(lean) + UP * math.sin(lean)
    height = spec["lidHeight"]
    hinge = Frame(deck(0, d / 2 - 0.0035, 0.0014), normal, UP * math.cos(lean) - face * math.sin(lean))
    centre = (0, height / 2)

    def edge(inset, behind):
        return [hinge(u, v, -behind) for u, v in rounded(w - 2 * inset, height - 2 * inset, max(0.002, r - inset), steps, centre)]

    loops = loft(metal, [edge(0.0009, 0), edge(0, 0.0009), edge(0, lid - 0.0018), edge(0.0018, lid)])
    metal.faces.new(loops[-1][::-1])
    # A dark barrel between the two halves.
    barrel = [
        [
            deck(side * w * spec["hinge"], d / 2 - 0.0042 + 0.0026 * math.cos(math.tau * k / 8), 0.0009 + 0.0026 * math.sin(math.tau * k / 8))
            for k in range(8)
        ]
        for side in (1, -1)
    ]
    loops = loft(black, barrel)
    black.faces.new(loops[0])
    black.faces.new(loops[-1][::-1])
    vw, vh, at_top = spec["view"]
    middle = (0, height - at_top - vh / 2)
    outline = picture(vw, vh, middle, spec.get("notch"))
    sheet(black, hinge, rounded(w - 0.0018, height - 0.0018, r - 0.0009, steps, centre), 0, [outline])
    sheet(bm(GLASS), hinge, outline, -0.0006)
    if spec.get("mark"):
        mark(metal, Frame(hinge(0, height / 2, -lid), -hinge.n, hinge.v))
    return Frame(hinge(*middle, -0.0006), hinge.n, hinge.v)


def picture(w, h, at, notch=None):
    """The lit area. The MacBook's has round upper corners and a camera notch."""
    if not notch:
        return rectangle(w, h, at)
    nw, nh = notch
    x, y, r, s = at[0], at[1], 0.0052, 0.0016
    points = [(w / 2, -h / 2)]
    points += [(w / 2 - r + r * math.cos(a), h / 2 - r + r * math.sin(a)) for a in (0, math.pi / 6, math.pi / 3, math.pi / 2)]
    points += [(nw / 2, h / 2), (nw / 2, h / 2 - nh + s), (nw / 2 - s, h / 2 - nh)]
    points += [(-nw / 2 + s, h / 2 - nh), (-nw / 2, h / 2 - nh + s), (-nw / 2, h / 2)]
    points += [(-w / 2 + r + r * math.cos(a), h / 2 - r + r * math.sin(a)) for a in (math.pi / 2, math.pi * 2 / 3, math.pi * 5 / 6, math.pi)]
    points += [(-w / 2, -h / 2)]
    return [(x + u, y + v) for u, v in points]


def mark(mesh, frame):
    """Sirui's own sun over a line of sea, where a maker's badge would be."""
    glossy, r = bm(DEVICE), 0.0125
    sun = [(r * math.cos(a), r * math.sin(a)) for a in (math.pi * k / 12 for k in range(13))]
    sheet(glossy, frame, sun, 0.0011)
    for y, half in ((-0.0034, 0.0175), (-0.0074, 0.0105)):
        sheet(glossy, frame, rounded(half * 2, 0.0016, 0.0007, 1, (0, y)), 0.0011)


# -- Put them on the desk --------------------------------------------------------------------------------------------

# The main screen goes back as far as its thinner body allows, clear of the desk mat.
MAIN = (-11.541, EYE.y)
CENTRE = DESK + 0.0695 + 0.5598 / 2
main = Frame((*MAIN, CENTRE), (1, 0, 0))
lit = screen(main, 0.9655, 0.5598, (0.9519, 0.5355), 0.0052, 0.0088, 0.0142, 0.115, 0.03)
strips(lit, 0.9519, 0.5355, 22)
for side in (-1, 1):
    leg(Frame((MAIN[0] - 0.0044, MAIN[1] + side * 0.352, DESK), (1, 0, 0)), 0.0795, 0.151, 0.0701, 0.017)

# The 31.5-inch turns to him from the corner, its middle level with the main screen's. It stands 5 cm further back than
# it did, which closes the gap between the two pictures and keeps its foot off the papers.
SIDE = Vector((-11.566, -5.885, CENTRE))
turn = Vector((EYE.x - SIDE.x, EYE.y - SIDE.y, 0)).normalized()
second = Frame(SIDE, turn)
lit = screen(second, 0.7126, 0.4102, (0.6974, 0.3923), 0.0035, 0.0088, 0.0142, 0.085, 0.02)
strips(lit, 0.6974, 0.3923, 16)
stand(Frame((SIDE.x - turn.x * 0.046, SIDE.y - turn.y * 0.046, DESK), turn), CENTRE - DESK - 0.004, (CENTRE - DESK - 0.034, 0.046 - 0.0229))

lit = laptop(
    GRAM,
    (-11.38, -4.06),
    dict(width=0.3785, depth=0.2642, base=0.0088, lid=0.0048, corner=0.009, lean=20, lidHeight=0.2562, hinge=0.4, rows=WIDE, gap=0.0026, caps=DEVICE, seams=GRAM,
         keys=(0.349, 0.1035, (0, 0.0548)), pad=(0.1315, 0.083, (-0.036, -0.0705)), view=(0.3662, 0.2289, 0.0086)),
)
strips(lit, 0.3662, 0.2289, 9)
lit = laptop(
    MACBOOK,
    (-11.31, -5.44),
    dict(width=0.3126, depth=0.2212, base=0.0109, lid=0.0046, corner=0.0125, lean=17, lidHeight=0.2176, hinge=0.42, rows=ANSI, gap=0.0025, caps=DEVICE, seams=MACBOOK,
         keys=(0.2745, 0.1105, (0, 0.0392)), pad=(0.131, 0.0815, (0, -0.0632)), view=(0.3024, 0.1964, 0.005), notch=(0.0365, 0.0063), mark=True),
)
strips(lit, 0.3024, 0.1964, 7, 3)

# -- Fit the new parts into the material batches ---------------------------------------------------------------------

scene = bpy.context.scene
owner = {name: bpy.data.objects["study__" + name] for name in (DEVICE, GLASS, GRAM, *CODE)}
retired = {
    "matte black device": [
        ((-11.83, -6.17, 0.879), (-11.22, -5.71, 1.39), 4),
        ((-11.735, -5.33, 0.879), (-11.505, -4.37, 1.53), 4),
        ((-11.54, -4.23, 0.89), (-11.19, -3.93, 0.895), 1),
    ],
    GLASS: [((-12, -6.2, 0.89), (-11.2, -3.7, 1.55), 3)],
    GRAM: [((-11.7, -4.3, 0.879), (-11.1, -3.7, 1.14), 2)],
    CODE[0]: [((-12, -6.2, 0.89), (-11.1, -3.7, 1.55), 30)],
    CODE[1]: [((-12, -6.2, 0.89), (-11.1, -3.7, 1.55), 7)],
    CODE[2]: [((-12, -6.2, 0.89), (-11.1, -3.7, 1.55), 10)],
}


def world(obj):
    co = np.empty(len(obj.data.vertices) * 3, dtype=np.float64)
    obj.data.vertices.foreach_get("co", co)
    m = np.array(obj.matrix_world, dtype=np.float64)
    return co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]


def digest(skip):
    """Every other mesh in the house, so nothing else can move without being seen."""
    h = hashlib.sha256()
    for obj in sorted(scene.objects, key=lambda o: o.name):
        if obj.type != "MESH" or obj.name in skip:
            continue
        h.update(obj.name.encode())
        h.update(np.array(obj.matrix_world, dtype=np.float32).tobytes())
        for attribute in ("position", "custom_normal"):
            layer = obj.data.attributes.get(attribute)
            if layer:
                vector = layer.data_type == "FLOAT_VECTOR"
                values = np.empty(len(layer.data) * (3 if vector else 2), dtype=np.float32 if vector else np.int32)
                layer.data.foreach_get("vector" if vector else "value", values)
                h.update(values.tobytes())
    return h.hexdigest()


changed = {o.name for o in owner.values()}
before = digest(changed)
receipt = {"unchangedBefore": before, "retired": {}, "added": {}}


def corners(obj):
    """Positions and shading of what stays, for an exact before and after."""
    p = world(obj)
    normals = np.array([n.vector[:] for n in obj.data.corner_normals], dtype=np.float32)
    verts = np.array([l.vertex_index for l in obj.data.loops])
    return p[verts], normals


kept = {}
for name, regions in retired.items():
    obj = owner[name]
    positions = world(obj)
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    mesh.verts.ensure_lookup_table()
    seen, islands = set(), []
    for v in mesh.verts:
        if v.index in seen:
            continue
        stack, island = [v], []
        seen.add(v.index)
        while stack:
            a = stack.pop()
            island.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen:
                    seen.add(b.index)
                    stack.append(b)
        islands.append(island)
    gone = []
    for low, high, count in regions:
        match = [i for i in islands if all(np.all(positions[v.index] >= low) and np.all(positions[v.index] <= high) for v in i)]
        assert len(match) == count, (name, low, len(match), count)
        gone += [v for i in match for v in i]
    receipt["retired"][name] = len(gone)
    p, n = corners(obj)
    stay = np.ones(len(positions), dtype=bool)
    stay[[v.index for v in gone]] = False
    loop_stay = np.array([stay[l.vertex_index] for l in obj.data.loops])
    kept[name] = (p[loop_stay], n[loop_stay])
    bmesh.ops.delete(mesh, geom=gone, context="VERTS")
    mesh.to_mesh(obj.data)
    mesh.free()
    obj.data.update()

source = bpy.data.materials[GRAM]
metal = source.copy()
metal.name = MACBOOK
bsdf = metal.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.052, 0.053, 0.057, 1)
bsdf.inputs["Metallic"].default_value = 0.8
bsdf.inputs["Roughness"].default_value = 0.36
metal.diffuse_color = (0.052, 0.053, 0.057, 1)



def facing(mesh, name):
    """Closed shells must enclose a positive volume. Counts them."""
    seen, closed = set(), 0
    for start in mesh.faces:
        if start in seen:
            continue
        stack, shell = [start], []
        seen.add(start)
        while stack:
            face = stack.pop()
            shell.append(face)
            for e in face.edges:
                for other in e.link_faces:
                    if other not in seen:
                        seen.add(other)
                        stack.append(other)
        if any(len(e.link_faces) != 2 for f in shell for e in f.edges):
            continue
        middle = sum((f.calc_center_median() for f in shell), Vector()) / len(shell)
        volume = sum((f.calc_center_median() - middle).dot(f.normal) * f.calc_area() for f in shell) / 3
        assert volume > 0, (name, volume, len(shell), tuple(middle))
        closed += 1
    return closed


from mathutils.bvhtree import BVHTree

new_tree = []
for name, mesh in parts.items():
    mesh.verts.ensure_lookup_table()
    mesh.verts.index_update()
    new_tree.append((name, BVHTree.FromBMesh(mesh, epsilon=0.0), len(mesh.faces)))
touching = []
lows, highs = np.array((-12.1, -6.45, 0.86)), np.array((-10.95, -3.7, 1.75))
for obj in scene.objects:
    if obj.type != "MESH" or not len(obj.data.vertices):
        continue
    p = world(obj)
    if np.any(p.max(axis=0) < lows) or np.any(p.min(axis=0) > highs):
        continue
    tree = BVHTree.FromPolygons([tuple(v) for v in p], [tuple(f.vertices) for f in obj.data.polygons])
    for name, own, _ in new_tree:
        pairs = own.overlap(tree)
        if pairs:
            touching.append((name, obj.name, len(pairs)))
# The two papers are laid by the page, 29 by 40 cm and 9 mm thick.
for at, yaw in (((-11.32, -5.9), -0.1), ((-10.99, -5.93), 0.01)):
    c, k = math.cos(yaw), math.sin(yaw)
    box = [(at[0] + x * c - y * k, at[1] + x * k + y * c, z) for z in (0.879, 0.8895) for x, y in ((-0.145, -0.2), (0.145, -0.2), (0.145, 0.2), (-0.145, 0.2))]
    tree = BVHTree.FromPolygons(box, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    for name, own, _ in new_tree:
        pairs = own.overlap(tree)
        nearest = min((tree.find_nearest(v.co)[3] for v in parts[name].verts), default=9)
        receipt.setdefault("paperClearance", {})[f"{name} {at}"] = round(nearest, 4)
        if pairs:
            touching.append((name, "paper", len(pairs)))
receipt["touching"] = touching
print("TOUCHING", touching)

for name, mesh in parts.items():
    data = bpy.data.meshes.new("desk " + name)
    matrix = owner[DEVICE].matrix_world.copy()
    mesh.transform(matrix.inverted())
    mesh.normal_update()
    bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=2e-5)
    shells = facing(mesh, name)
    for f in mesh.faces:
        f.smooth = True
    mesh.to_mesh(data)
    receipt["added"][name] = {"vertices": len(mesh.verts), "faces": len(mesh.faces), "closedShells": shells}
    mesh.free()
    data.materials.append(metal if name == MACBOOK else bpy.data.materials[name])
    obj = bpy.data.objects.new("study__" + name if name == MACBOOK else "desk " + name, data)
    scene.collection.objects.link(obj)
    obj.matrix_world = matrix
    bpy.context.view_layer.update()
    # Let each broad face set the shading, so a fine chamfer reads as a rounded edge.
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new("Weighted", "WEIGHTED_NORMAL")
    modifier.weight = 50
    modifier.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    if name == MACBOOK:
        obj["softened"] = True
        continue
    target = owner[name]
    old = len(target.data.loops)
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()
    p, n = corners(target)
    was, shade = kept[name]
    assert len(was) == old
    assert np.abs(p[:old] - was).max(initial=0) == 0, name
    turn_of = float(np.linalg.norm(n[:old] - shade, axis=1).max(initial=0))
    assert turn_of < 1e-6, (name, turn_of)

after = digest(changed | {"study__" + MACBOOK})
assert after == before, "Something else in the house moved"
receipt["unchangedAfter"] = after

# Measure what was built: every connected sheet of glass, across its corners.
glass = owner[GLASS]
points = world(glass)
_, weld = np.unique(np.round(points, 5), axis=0, return_inverse=True)
weld = weld.reshape(-1)
root = list(range(weld.max() + 1))


def find(i):
    while root[i] != i:
        i = root[i]
    return i


for face in glass.data.polygons:
    ids = [find(int(weld[v])) for v in face.vertices]
    for other in ids[1:]:
        root[find(other)] = find(ids[0])
sheets = {}
for i, label in enumerate(weld):
    sheets.setdefault(find(int(label)), []).append(i)
report = []
for members in sheets.values():
    q = points[members]
    edges = q[:, None] - q[None]
    reach = np.linalg.norm(edges, axis=2)
    if reach.max() < 0.2:
        continue
    # The sheet's own upright and level directions, from its facing.
    c = q - q.mean(axis=0)
    normal = np.linalg.svd(c, full_matrices=False)[2][2]
    level = np.cross([0, 0, 1], normal)
    level /= np.linalg.norm(level)
    upright = np.cross(normal, level)
    size = float(np.ptp(c @ level)), float(np.ptp(c @ upright))
    report.append({"inches": round(math.hypot(*size) / 0.0254, 2), "metres": [round(v, 4) for v in size]})
report.sort(key=lambda row: -row["inches"])
receipt["glass"] = report
assert [round(row["inches"], 1) for row in report] == [43.0, 31.5, 17.0, 14.2], report
scene["studyDeskRevision"] = 2
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "fit.blend"), compress=True)
(OUT / "receipt.json").write_text(json.dumps(receipt, indent=1) + "\n", encoding="utf-8", newline="\n")
print("RECEIPT", json.dumps(receipt["added"]))
print("GLASS", json.dumps(report))
