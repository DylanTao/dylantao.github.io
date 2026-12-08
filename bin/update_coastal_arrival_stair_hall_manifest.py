"""The manifest edits that go with the opened stair hall (bin/coastal_arrival_stair_hall.py).

It runs after the house is installed and exported. It edits only these parts of
assets/models/home/manifest.json:

- the light cages: the hall's cage follows the stair as a surveyed frame, so its probes stand in air,
  and the Private living room's own region reaches the bar;
- the arrival receivers: they now cover the passage under the living floor and the gap between the
  hall and the gate;
- the hall's installations:
  - the old hall's rail lines, the pavilion brow, the well wash and the bodiless entrance point
    go, because their fixtures are gone;
  - the moved brass ceiling light follows its body;
  - the handrail line, the bed lights and the bar's shelf line are added;
- the entrance's headroom: the lowest clearance the native verifier measured over the stair
  (artwork/coastal-home/reviews/arrival-b/native-route.json), which the manifest repeats.

Running it again changes nothing. Pass --check to fail if the manifest is not already in that state. Run Prettier on
the manifest after writing it.
"""

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "assets/models/home/manifest.json"
NATIVE_ROUTE = ROOT / "artwork/coastal-home/reviews/arrival-b/native-route.json"

HALL = {"min": [-3.45, -0.1, 16.14], "max": [1.5, 7.3, 23.2]}
COURT = {"min": [-1.8, 4.9, 23.0], "max": [1.53, 9.2, 27.9]}
PASSAGE = {"min": [-1.8, -0.1, 13.6], "max": [1.53, 2.55, 16.5]}

# The stair's mean floor in the hall rises from y 1.22 at z 16.4 to 4.43 at z 23.0. The cage is
# drawn in that frame: x across (the beds to the east wall), y above the inclined floor, z along. Its
# eight probes stand 0.8 and 2.0 m above that line at x -1.85 and 0.25, z 18.05 and 21.35. All of
# them are in the air of the hall, clear of the beds' kerb, the stair's mass and the rock behind
# the east wall.
ARRIVAL_CAGE = {
    "id": "arrival-hall",
    "frame": {"origin": [-0.1, 1.22, 16.4], "along": [0.0, 1.0], "slope": 0.4864},
    "min": [-2.9, 0.2, 0.0],
    "max": [1.3, 2.6, 6.6],
}
# Private living's cage stopped at z 12.8. The bar on the back wall stands at z 14.9 to 15.62,
# x -2.04 to 1.92, so the room's own region now reaches it. Its owner, finish_metadata in
# bin/coastal_retreat.py, carries the same region.
LIBRARY_UPPER_REGION = {"min": [-4.3, 2.55, 10.0], "max": [2.0, 4.7, 15.55]}

RECEIVERS = [
    {"min": [-3.5, -0.1, 15.6], "max": [3.4, 10.9, 23.2]},
    {"min": [-1.72, 4.92, 24.24], "max": [1.46, 9.18, 31.87]},
    # The passage under the living floor, the last two metres before the hall. Further toward the
    # foyer (z 11.1 to 13.6) the living room's lights and the pool's reach the passage's receiver
    # box, and they would take the arrival group past its ten points; the living group holds it.
    {"min": [-2.1, -0.1, 13.65], "max": [2.1, 2.5, 15.6]},
    # The gate, between the hall and the court (z 23.2 to 24.24).
    {"min": [-1.8, 1.5, 23.2], "max": [1.53, 9.18, 24.24]},
]

RETIRED_LINES = ("arrival-rail-a", "arrival-rail-b", "arrival-rail-c", "arrival-well-wash", "portal-brow")
RAIL_X = 1.264


def rail(key, a, b, region):
    return {
        "id": f"arrival-handrail-{key}",
        "a": [RAIL_X, a[1], a[0]],
        "b": [RAIL_X, b[1], b[0]],
        "intensity": 0.9,
        "color": [1.0, 0.72, 0.46],
        "schedule": "entrance",
        "transport": True,
        "glowTag": "arrival-handrail",
        "region": region,
    }


# The light line under the oak rail, 3 cm below its top (bin/coastal_arrival_stair_hall.py rail_paths),
# as (z, y) at the ends of its three straight runs.
NEW_LINES = [
    # The first run's light reaches back along the passage to the foyer (z 11.1). Its region used to
    # stop at z 13.6, and the passage's floor fell from 0.35 to 0.014 across that line at noon. The
    # passage's surfaces are the arrival group's (their installationGroup), so they take the arrival
    # pack; that pack already holds this line, and the region adds no source to any pack.
    rail("first", (14.10, 0.93), (18.57, 3.66), {"min": [-1.8, -0.1, 11.1], "max": [1.5, 7.3, 19.0]}),
    rail("hall", (20.02, 3.70), (24.45, 6.43), {"min": [-1.8, 2.5, 19.8], "max": [1.53, 9.2, 24.6]}),
    rail("court", (25.90, 6.46), (27.74, 7.60), COURT),
    {
        # Three small bronze bed lights low in the planting, read as one line along the beds.
        "id": "arrival-bed-lights",
        "a": [-3.30, 2.62, 17.54],
        "b": [-3.30, 3.85, 21.18],
        "intensity": 0.5,
        "color": [1.0, 0.76, 0.52],
        "schedule": "steps",
        "transport": True,
        "glowTag": "arrival-bed-light",
        "region": HALL,
    },
    {
        # The lit shelf over the bar in Private living: on at a third by day, fuller at night.
        "id": "private-bar-shelf",
        "a": [-1.58, 4.205, 15.38],
        "b": [1.58, 4.205, 15.38],
        "intensity": 0.6,
        "color": [1.0, 0.72, 0.46],
        "schedule": "listening",
        "transport": False,
        "glowTag": "private-bar-shelf",
        "region": {"min": [-2.2, 2.6, 14.4], "max": [2.2, 5.0, 15.65]},
    },
]
MOVED_POINT = ("arrival-daylight-1", [0.75, 5.935, 19.85])
BODILESS_ENTRANCE = [0.0, 2.9, 17.0]


def apply(config):
    regions = [r for r in config["lightTransportRegions"] if r["id"] not in ("arrival-hall", "library-upper")]
    config["lightTransportRegions"] = regions + [ARRIVAL_CAGE]
    next(room for room in config["rooms"] if room["id"] == "library-upper")["lightRegion"] = LIBRARY_UPPER_REGION
    config["installationReceivers"]["groups"]["arrival"] = RECEIVERS
    lines = [line for line in config["installationLines"] if line["id"] not in RETIRED_LINES and line["id"] not in {n["id"] for n in NEW_LINES}]
    for line in lines:
        if line["id"] == "back-wall-graze":
            # The graze over the bar's battens is on by day too, like the shelf under it.
            line["schedule"] = "listening"
    config["installationLines"] = lines + NEW_LINES
    for point in config["installationPoints"]:
        if point["id"] == MOVED_POINT[0]:
            point["position"] = MOVED_POINT[1]
    entrance = config["interiorLights"]["entrance"]
    entrance["positions"] = [p for p in entrance["positions"] if p != BODILESS_ENTRANCE]
    config["entrance"]["headroom"] = json.loads(NATIVE_ROUTE.read_text(encoding="utf-8"))["minimumHeadroom"]
    return config


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    current = json.loads(MANIFEST.read_text(encoding="utf-8"))
    config = apply(json.loads(MANIFEST.read_text(encoding="utf-8")))
    if args.check:
        if config != current:
            raise SystemExit("the manifest does not carry the stair hall's light edits")
        print("manifest carries the stair hall's light edits")
        return
    # Written plainly; run Prettier on the manifest afterwards, as for the other manifest writers.
    MANIFEST.write_text(json.dumps(config, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print("manifest updated for the stair hall; now run prettier --write on it")


if __name__ == "__main__":
    main()
