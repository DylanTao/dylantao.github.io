"""Summarize only the entrance visits, retaining the raw traces outside the site."""
import json
import statistics
import sys
from pathlib import Path

OUT = Path(".jekyll-cache/visual-qa/gate")


def load(name):
    return json.loads((OUT / name).read_text(encoding="utf8"))


def analyze(tag):
    sample = load(tag + ".json")
    events = {label: t for t, label in sample["events"]}
    gaps = list(zip(sample["frames"], sample["frames"][1:]))
    worst = max(gaps, key=lambda pair: pair[1] - pair[0])
    row = {
        "readyMs": sample["ready"],
        "walkMs": sample["walk"],
        "distance": round(sample["distance"], 3),
        "z": round(sample["position"][2], 3),
        "draws": sample["drawCalls"],
        "triangles": sample["triangles"],
        "renderer": sample["gpu"],
        "mirror": sample.get("mirror"),
        "avatar": sample["avatarId"],
        "errors": sample["errors"],
        "markersMs": events,
        "rafLongestMs": round(worst[1] - worst[0]),
        "rafLongestFrom": round(worst[0]),
        "controller": sample["frameTiming"],
    }
    if not sample["parts"]:
        return row
    stages = {}
    for (start, _), (end, stage) in zip(sample["parts"], sample["parts"][1:]):
        if stage != "begin":
            stages.setdefault(stage, []).append(end - start)
    row["stageMs"] = {
        key: {"median": round(statistics.median(times), 1), "max": round(max(times), 1)}
        for key, times in stages.items()
    }
    row["glOver30Ms"] = [call[:4] for call in sample["calls"] if call[2] > 30]
    profile = load(tag + ".cpuprofile")
    parent = {c: n["id"] for n in profile["nodes"] for c in n.get("children", [])}
    frames = {n["id"]: n["callFrame"] for n in profile["nodes"]}
    tally = {"all": 0, "threeRender": 0, "wildlife": 0, "uniformCache": 0}
    for node in profile["samples"]:
        tally["all"] += 1
        stack = set()
        while node in parent:
            call = frames[node]
            name = call["url"].split("?")[0].split("/")[-1]
            if name == "three.module.min.js" and call["functionName"].endswith(".render"):
                stack.add("threeRender")
            if name == "wildlife.mjs" and call["functionName"] == "update":
                stack.add("wildlife")
            if name == "uniform-cache.mjs":
                stack.add("uniformCache")
            node = parent[node]
        for key in stack:
            tally[key] += 1
    row["inclusiveCpuSamples"] = tally
    return row


if __name__ == "__main__":
    names = sys.argv[1:] or ["profile-base", "profile-warm", "base1", "warm1", "warm2", "base2"]
    print(json.dumps({tag: analyze(tag) for tag in names}, indent=2))
