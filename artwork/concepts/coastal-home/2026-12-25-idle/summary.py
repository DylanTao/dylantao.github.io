"""Print the paired, post-load navigation and 3D measurements from probe.cjs."""
import json
from pathlib import Path
from statistics import median

out = Path(".jekyll-cache/visual-qa/idle")


def read(name):
    data = json.loads((out / (name + ".json")).read_text(encoding="utf8"))
    assert not data["errors"]
    return data


def row(run):
    screen = run["screen"]
    sample = {name: ms for name, ms in screen["fp"]}
    sample["homeLoad"] = screen["load"]
    sample["requests"] = len([entry for entry in run["ledger"] if "controller.mjs" not in entry["path"]])
    if "navigation" in run:
        nav = run["navigation"]
        sample["prefetched"] = nav["delivery"] == "navigational-prefetch"
        sample["responseStart"] = round(nav["first"], 1)
        sample["publicationLoad"] = round(nav["load"], 1)
    elif "opening" in run:
        scene = run["opening"]
        used = [entry for entry in scene["records"] if entry["url"].endswith("manifest.json")]
        assert scene["cache"] == "restored" and scene["avatar"] == "lizard" and scene["draws"] > 0
        sample.update(
            manifestWire=used[0]["body"],
            firstManifestStart=used[0]["start"],
            firstManifestAfterLoad=round(screen["click"] + used[0]["start"] - screen["load"]),
            firstManifestEnd=used[0]["end"],
            manifestAfterClick=used[-1]["transferred"],
            manifestDuration=used[-1]["duration"],
            manifestEnd=used[-1]["end"],
            houseStart=next(e["start"] for e in scene["records"] if e["url"].endswith("home-shell.glb")),
            firstFrame=scene["firstFrame"],
            clickToReady=scene["wall"],
            draws=scene["draws"],
        )
    return sample


def pairs(kind):
    samples = {}
    for path in sorted(out.glob(f"{kind}-base[1-9].json")):
        key = path.stem
        other = key.replace("-base", "-new")
        if (out / (other + ".json")).exists():
            samples[key] = row(read(key))
            samples[other] = row(read(other))
    return samples


def compare(rows):
    return {
        variant: {
            key: round(median(data[key] for name, data in rows.items() if variant in name), 2)
            for key in next(iter(rows.values()), {})
            if key != "prefetched"
        }
        for variant in ("base", "new")
    }


if __name__ == "__main__":
    links = pairs("link")
    visits = pairs("open")
    idle = pairs("paint-idle")
    print(json.dumps({
        "staleCache": read("paint-stale")["hint"],
        "idle": idle,
        "idleMedian": compare(idle),
        "publications": links,
        "publicationsMedian": compare(links),
        "scene": visits,
        "sceneMedian": compare(visits),
    }, indent=2))
