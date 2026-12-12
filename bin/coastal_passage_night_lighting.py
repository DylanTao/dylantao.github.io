"""Fit the twilight practicals to the B entry and the lowered tea garden."""

import bpy
from mathutils import Vector

from coastal_arrival_b_garden_lights import PREFIX, fit_fixture, native, surface, web
from coastal_decor import material


COOL = (0.53, 0.64, 0.82)
HONEY = (1.0, 0.63, 0.34)
ENTRY_GRAZE = "entry-b-apron-wash"
ENTRY_SEAT = "entry-b-garden-seat"
TEA_WASH = "tea-garden-window-wash"
TEA_LANTERN = "tea-garden-lantern"
TEA_WINDOW = "core_tea_garden_window_head__pale oak"
COOL_OPAL = "Passage marker · blue-grey opal"


def record(records, key):
    return next(item for item in records if item["id"] == key)


def cool_opal():
    glass = material(COOL_OPAL, (0.61, 0.65, 0.70), roughness=0.72)
    surface = glass.node_tree.nodes["Principled BSDF"]
    surface.inputs["Emission Color"].default_value = (*COOL, 1)
    surface.inputs["Emission Strength"].default_value = 0.22
    return glass


def seat(scene, owner, x, y, z, bearing, width):
    origin = Vector((x, y, z))
    _, point, normal = surface(scene, owner, origin, bearing, 3)
    # Check both ends too. The timber cheek is split where the canopy begins.
    tangent = web(normal.cross(Vector((0, 0, 1))).normalized(), rounded=False)
    for side in (-1, 1):
        _, end, end_normal = surface(scene, owner, origin + Vector(tangent) * (side * width / 2), bearing, 3)
        if end_normal.dot(normal) < 0.999 or abs((end - point).dot(normal)) > 0.002:
            raise ValueError(f"The fixture needs a continuous face on {owner}")
    return point, normal


def fit_marker(scene, slug, owner, point, normal, width, receiver, glow, *, cool=False):
    prefix = f"{PREFIX}light_{slug}"
    for name in (f"{prefix}_shield", f"{prefix}_diffuser"):
        prior = scene.objects.get(name)
        if prior:
            bpy.data.objects.remove(prior, do_unlink=True)
    emitter, names = fit_fixture(slug, point, normal, width)
    for name in names:
        obj = scene.objects[name]
        obj["installationGroup"] = receiver
        obj["noContactOcclusion"] = True
        if name.endswith("_diffuser"):
            obj["installationGlow"] = glow
            if cool:
                obj.data.materials[0] = cool_opal()
    return emitter, {"mount": owner, "face": web(point), "emitter": web(emitter), "meshes": names}


def fit_passage_night_lighting(scene, config, *, tea_target=(-6.36, -0.68, 5.52)):
    """Return the changed fittings and their measured mounts for the shell export."""
    points = config["installationPoints"]
    lines = config["installationLines"]
    apron = record(lines, ENTRY_GRAZE)
    planting = record(points, ENTRY_SEAT)
    lantern = record(points, TEA_LANTERN)
    seat_lens = scene.objects[f"{PREFIX}light_garden-seat_diffuser"]

    timber = "core_garden_threshold_oak_portal"
    opening = seat(scene, timber, 0.195, 8.55, 31.38, (-1, 0, 0), 0.23)
    window = seat(scene, TEA_WINDOW, -6.48, 1.313, 3.78, (0, 0, -1), 0.152)
    amber, amber_record = fit_marker(scene, "west-reveal", timber, *opening, 0.23, "arrival", ENTRY_GRAZE)
    tea, tea_record = fit_marker(scene, "tea-window", TEA_WINDOW, *window, 0.152, "exterior", TEA_WASH, cool=True)

    along = opening[1].cross(Vector((0, 0, 1))).normalized()
    apron.update(
        a=web(amber - 0.095 * along),
        b=web(amber + 0.095 * along),
        intensity=5.5,
        color=HONEY,
        emitterRadius=0.019,
        glowTag=ENTRY_GRAZE,
        region={"min": [-1.54, 8.08, 30.48], "max": [1.22, 8.54, 31.865]},
    )
    # The old wall point and overhead line shared this job. The new line's
    # two ends lie inside one actual shield instead of duplicating its light.
    points[:] = [item for item in points if item["id"] not in ("entry-b-west-reveal", TEA_WASH)]

    # Retain the seat's fitted visor, axis and measured obstruction map.
    seat_lens.data.materials[0] = cool_opal()
    seat_lens["installationGlow"] = ENTRY_SEAT
    planting.update(color=COOL, intensity=0.38, glowTag=ENTRY_SEAT)

    # Reach the stone and planting inside the window without crossing the
    # stone fin into living or illuminating the bedroom above.
    reception = {"min": [-8.17, -1.025, 3.55], "max": [-5.43, 1.28, 6.25]}
    direction = (native(tea_target) - tea).normalized()
    if direction.z >= -0.2 or direction.y >= -0.15:
        raise ValueError("The tea fixture must aim down and into the bay")
    points.append({
        "id": TEA_WASH,
        "schedule": "steps",
        "position": web(tea),
        "intensity": 0.76,
        "color": COOL,
        "cone": [*web(direction), 0.74],
        "region": reception,
        "transport": False,
        "emitterRadius": 0.026,
        "glowTag": TEA_WASH,
    })
    receivers = config["installationReceivers"]["groups"]
    if isinstance(receivers["exterior"], dict):
        receivers["exterior"] = [receivers["exterior"]]
    if reception not in receivers["exterior"]:
        receivers["exterior"].append(reception)

    # Let the paper lantern produce a short diffuse return from the actual
    # timber and stone around it. Its position, color and direct power stay put.
    lantern.update(transport=True, distance=1.40)
    return {"entrance": amber_record, "teaWindow": tea_record, "seatDiffuser": seat_lens.name}
