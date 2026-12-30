"""Verify the resident coast renderer evidence without a browser or GPU.

python verify.py                         # evidence.json beside this file
python verify.py --runs DIR --stone RAW  # DIR/<name>/run.json; original stone-set output
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct

HERE = Path(__file__).resolve().parent
ARCHIVE = HERE.parent if (HERE.parent / "2026-12-30-stone-set/measurements.json").is_file() else Path("artwork/concepts/coastal-home")
ORDER = (0, 1, 2, 3, 0, 2)
SIZES = {720: (1280, 2048, 2), 1080: (1920, 4096, 3)}
# Depth was not in measurements.json. Pin the original geom{2,3} WebGL and
# WebGPU depth captures, which agreed byte for byte. --stone rechecks both.
DEPTH = {
    720: (
        "28477fa85d68e499c48fadf30f2a4bdb74fae0f6bb9d0ce321d86dcdd98420b1",
        "e63284f68e9685ada067c83c34c6f5d62792510a441cd46fd090d99897c010f6",
        "1d42b75055161a5eea9727045b84131ce2e9d30d0717d7a8bda8052646e4a86b",
    ),
    1080: (
        "c339fb0302fe0823effcc6a8d5ad66327e4904ab1238cfcf2fefd0dd3743fcad",
        "1f99e072e66347a0ad299cba26cc18ebae73b850e23e1fad3f303be6418ace26",
        "d434badc802247ef2f2061db9837b46e553ba53fa09a4304f5f790d50a227670",
    ),
}
# Single color target, then the original diagnostic shader with two extra targets.
ROCK = (
    "b3fc02a59a31a21443db1fa31774d015b3f7a5e406c21707a5cef3984092a94b",
    "631ed743b2642c221401c6c07c33de644ee210350c3ee17f6c76c6d484724e66",
)
PILOT = {"air": (1067731, 1068884, 1071429), "out": (49463, 49604, 49335)}
COUNTS = [1845, 2877, 100683, 188508, 588, 137529, 191595, 222, 39, 375, 48]
MAXIMA = [660, 575, 23282, 32964, 185, 26750, 34004, 77, 14, 134, 19]


def read(path):
    return json.loads(path.read_bytes())


def require(condition, context):
    if not condition:
        raise ValueError(str(context))


def references(stone):
    result = {}
    for views in read(ARCHIVE / "2026-12-30-stone-set/measurements.json")["views"]:
        h = views[0]["h"]
        w, _, size = SIZES[h]
        require(len(views) == 4 and h not in result, ("invalid views", h))
        frames = []
        if stone:
            root = stone / f"geom{size}"
            score = read(root / "score.json")
            require(not score["failures"] and len(score["frames"]) == 4, root)
            inputs = read(stone / f"join{size}/inputs.json")
            for j, (count, maximum) in enumerate(zip(COUNTS, MAXIMA), 1):
                key = f"{j}-idx"
                raw = (stone / f"join{size}/{key}.bin").read_bytes()
                require(hashlib.sha256(raw).hexdigest() == inputs["assets"][key]["hash"]
                        and max(struct.unpack(f"<{count}I", raw)) == maximum, ("Index bank", size, j))
        for i, v in enumerate(views):
            require((v["w"], v["h"], v["frame"]) == (w, h, i), ("pose", h, i))
            sun = v["maps"]["directionalShadowMap[0]"]
            require(sun["rebuilt"] == sun["native"], ("shadow", h, i))
            require(v["lit"]["n"] > 0 and v["lit"]["controlOver"] > 0
                    and v["lit"]["peak"] <= 1/1024 and not v["lit"]["over"]
                    and v["air"]["peak"] <= 1/1024 and not v["air"]["unsupported"]
                    and not v["air"]["alphaChanges"] and not v["air"]["over"]
                    and v["display"]["peak"] <= 1 and not v["display"]["alpha"]
                    and not v["display"]["over"], ("prior gate", h, i))
            if 0 < i < 3:
                require(v["delta"]["peak"] <= 2 and v["stale"]["over"] > 100, ("motion", h, i))
            frame = dict(sun=sun["rebuilt"], lit=v["lighting"][1], depth=DEPTH[h][min(i, 2)],
                         air=v["airHashes"][1], out=v["rgba"][1])
            if stone:
                s = score["frames"][i]
                require(s["triangles"] == 208103 and not s["failed"] and not s["omitted"]
                        and s["covered"] == v["lit"]["n"] and len(s["groups"]) == 11
                        and all(g["native"] == g["port"] and not g["mismatch"] for g in s["groups"].values()),
                        ("native geometry", h, i))
                for backend in ("gl", "gpu"):
                    key = backend + "-depth"
                    raw = (root / f"{i}-{key}").read_bytes()
                    require(len(raw) == w*h*4 and hashlib.sha256(raw).hexdigest() == s["hashes"][key] == frame["depth"],
                            (h, i, key))
            frames.append(frame)
        require(frames[2] == frames[3] and all(len({p[key] for p in frames}) == 3 for key in frames[0]), ("motion", h))
        result[h] = frames
    require(result.keys() == SIZES.keys(), "Missing reference resolution")
    return result


def resources(stats, metrics, w, h, shadow):
    diagnostics = stats["traces"]
    require(type(diagnostics) is bool and stats["rock"]["shader"] == ROCK[diagnostics], "Wrong rock variant")
    sun = stats["sun"]
    kind = sun.get("indexFormat", "uint32")
    require(kind in ("uint16", "uint32"), "Unknown index type")
    small = kind == "uint16"
    require(stats.get("compact", False) is small, "Width flag disagrees with actual index type")
    expected = dict(width=shadow, height=shadow, draws=1304, triangles=1644688, frameCount=4,
                    uniqueStates=3, frameUploadBytes=0, frameCopyBytes=114728, frameCopies=2,
                    bufferBytes=31037896 if small else 39862444, textureBytes=8*shadow**2)
    expected["initUploadBytes"] = expected["bufferBytes"]
    expected["totalBytes"] = expected["bufferBytes"] + expected["textureBytes"]
    for s in (sun, metrics["sun"]):
        require(all(s[k] == v for k, v in expected.items()), "Sun state or allocation mismatch")
        require(s.get("indexFormat", "uint32") == kind and (not small or s["maxIndex"] == 52576), "Sun index bound")
        require(s["buffers"]["sun-indices"] == (8824548 if small else 17649096), "Sun index allocation")
    rock, post = metrics["rock"], metrics["filter"]
    require(rock["textures"] == 768*1024*8 + w*h*(36 if diagnostics else 20), "Wrong render targets")
    if small:
        require(stats["rock"]["originalMaxima"] == MAXIMA and stats["rock"]["indexTypes"] == ["uint16"]*11,
                "Rock index types or maxima")
    elif "indexTypes" in stats["rock"]:
        require(stats["rock"]["indexTypes"] == ["uint32"]*11, "Wide rock index types")
    # Each mesh has its own buffer and odd-length 16-bit arrays need a final padding word.
    index_bytes = sum(4*((n+1)//2 if small else n) for n in COUNTS)
    require(rock["buffers"] == 6951312 - 4*sum(COUNTS) + index_bytes and stats["rock"]["uniquePayloads"] == 87,
            "Geometry bank")
    if "packed" in stats:
        require(stats["requests"] == (1 if stats["packed"] else 94) and metrics["fetches"] == 94, "Payload requests")
        require(stats["bodyBytes"] == expected["bufferBytes"] + rock["buffers"] + 768*1024*8, "Input bytes")
    x, y, textures = w, h, 20*w*h
    for _ in range(5):
        x, y = (x+1)//2, (y+1)//2
        textures += 16*x*y
    require(post["textures"] == textures and post["buffers"] == 20104, "Post allocation")
    for kind_of_resource in ("textures", "buffers"):
        subtotal = sum(r["bytes"] for r in post["resources"] if r["kind"] == kind_of_resource)
        require(post[kind_of_resource] == subtotal, "Post resource breakdown")
    for group in (rock, post):
        require(group["total"] == group["textures"] + group["buffers"], "Buffer accounting")
    require(metrics["resources"] == sun["totalBytes"] + rock["total"] + post["total"], "Total allocation")
    return kind


def verify_trial(name, trial, refs):
    stats, metrics = trial["stats"], trial["metrics"]
    w, h = stats["dims"]
    width, shadow, _ = SIZES[h]
    pilot = name == "pilot"
    require(w == width and not trial["errors"], "Wrong width or browser errors")
    kind = resources(stats, metrics, w, h, shadow)
    loops = stats["loops"]
    require(len(metrics["rows"]) == loops and (not loops or metrics["framesPerBatch"] == 12), "Burst count")
    require(len(metrics["passes"]) == (min(6, loops) if metrics["timed"] else 0), "Timestamp batches")
    require(all(p["count"] == 204 for p in metrics["passes"]), "Expected 17 passes per frame")
    require(not pilot or (h == 720 and not stats["traces"] and kind == "uint32"), "Unexpected pilot")
    expected = {(k, key) for k in range(6) for key in PILOT} if pilot else set()
    failures = [tuple(f) for f in trial["failures"]]
    require(len(failures) == len(expected) and set(failures) == expected, "Unexpected failure ledger")
    sizes = dict(sun=shadow**2*4, lit=w*h*16, depth=w*h*4, air=w*h*8, out=w*h*4)
    pending = {(k, key) for k in range(6) for key in sizes}
    seen = {}
    for c in trial["checks"]:
        k, key, i = c["k"], c["key"], c["i"]
        slot = k, key
        require(slot in pending and i == ORDER[k] and c["bytes"] == sizes[key], ("Invalid check", slot))
        pending.remove(slot)
        original, actual = c["original"], c["actual"]
        require(original == refs[h][i][key] and re.fullmatch("[a-f0-9]{64}", actual), ("Bad reference", slot))
        require(actual == seen.setdefault((min(i, 2), key), actual), ("Repeat changed", slot))
        if slot in expected:
            require(actual != original and c["different"] == PILOT[key][min(i, 2)]
                    and c["peak"] == (1 if key == "out" else 2**-11) and c["alpha"] == 0, ("Pilot", slot))
        else:
            require(actual == original and not any(c.get(t, 0) for t in ("different", "peak", "alpha")),
                    ("Not byte-identical", slot))
    require(not pending, ("Missing checks", pending))
    mode = "diagnostic" if stats["traces"] else "single"
    print(f"{name}: {w}x{h} {kind} {mode}, {30-len(expected)}/30 exact, {metrics['resources']:,} B"
          + (" (preserved rounding failure)" if pilot else ""))
    return h, mode, kind


def verify(evidence, stone=None, partial=False):
    refs = references(stone)
    require("pilot" in evidence and "even" in evidence, "Missing before/after rounding control")
    modes = set()
    for name, trial in evidence.items():
        try:
            mode = verify_trial(name, trial, refs)
        except (ValueError, TypeError, KeyError, IndexError) as error:
            raise ValueError(f"{name}: {error}") from error
        if name != "pilot":
            modes.add(mode)
    required = {(h, "single", kind) for h in SIZES for kind in ("uint32", "uint16")}
    if not partial:
        require(required <= modes, ("Missing trials", required - modes))
        require(all(any(height == h and mode == "diagnostic" for height, mode, _ in modes) for h in SIZES),
                "Missing a diagnostic comparison")
    print("Partial check only" if partial else "Both sizes and both target modes verified")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evidence", type=Path, nargs="?", default=HERE / "evidence.json")
    parser.add_argument("--runs", type=Path, help="Use trial subdirectories with run.json instead")
    parser.add_argument("--stone", type=Path, help="Additionally check raw native geometry and both depth captures")
    parser.add_argument("--partial", action="store_true", help="Check pilot and available trials while collecting")
    args = parser.parse_args()
    records = ({p.parent.name: read(p) for p in sorted(args.runs.glob("*/run.json"))}
               if args.runs else read(args.evidence))
    verify(records, args.stone, args.partial)
