"""Run at the repository root after the exploratory and four matched visits."""
import json
import sys
from pathlib import Path

out = Path(".jekyll-cache/visual-qa/gate-draw")


def read(name):
    return json.loads((out / name).read_text(encoding="utf8"))


def visit(tag):
    p = read(tag + ".cpuprofile")
    d = read(tag + ".json")
    assert not d["errors"] and d["position"][2] < 32.21
    hits = sum(node.get("hitCount", 0) for node in p["nodes"] if node["callFrame"]["url"].endswith("/uniform-cache.mjs"))
    return {
        "renderer": d["gpu"],
        "endZ": round(d["position"][2], 3),
        "cpuSamples": len(p["samples"]),
        "uniformSelf": hits,
        "uniformSharePercent": round(100 * hits / len(p["samples"]), 2),
        "completeFrames": sum(stage == "end" for _, stage in d["parts"]),
        "mirror": d["mirror"],
        "renderBufferDirectCalls": d["counts"],
        "frameTiming": d["frameTiming"],
    }


if __name__ == "__main__":
    order = sys.argv[1:] or ["profile1", "profile2", "profile-base2", "profile3", "profile-base3"]
    print(json.dumps({name: visit(name) for name in order}, indent=2))
