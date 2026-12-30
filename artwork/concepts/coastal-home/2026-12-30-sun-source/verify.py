"""Cross-check the independently rendered inputs all the way to display output.
Run from repo root with the parent directory containing join2, air2, run2b and their 1080p siblings.
"""
from pathlib import Path
import hashlib
import json
import sys

def read(p):
    return json.loads(p.read_bytes())

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def audit(study):
    result = []
    for key, width in ((2, 1280), (3, 1920)):
        lit, air, screen = (study / sub for sub in (f"join{key}", f"air{key}", f"run{key}b"))
        sources = read(lit / "sources.json")
        shade = read(lit / "score.json")
        atmosphere = read(air / "score.json")
        display = read(screen / "score.json")
        assert not shade["failed"] and not atmosphere["failures"] and not display["failures"]
        assert len(sources) == len(shade["reports"]) == len(atmosphere["frames"]) == 4
        assert width == display["width"]
        poses = []
        for i, row in enumerate(sources):
            s, a, d = shade["reports"][i], atmosphere["frames"][i], display["frames"][i]
            assert row["w"] == width and row["h"] == display["height"]
            assert row["frame"] == s["pose"] == a["i"] == d["i"] == i
            assert all(m["native"] == m["rebuilt"] for k,m in row["maps"].items() if k != "envMap")
            assert not (s["skyMismatch"] or s["idMismatch"] or s["total"]["over"] or a["upstreamFailed"])
            assert 0 < s["total"]["n"] == a["covered"] == d["gl"]["covered"] == d["gpu"]["covered"]
            assert s["total"]["peak"] <= 1/1024 and a["air"]["peak"] <= 1/1024
            assert d["display"]["peak"] <= 1 and not d["display"]["alpha"]
            if 0 < i < 3:
                assert d["delta"]["peak"] <= 2 and d["stale"]["over"] > 100
            for n, backend in enumerate(("gl","gpu")):
                assert a["lighting"][n] == sha(lit / f"{i}-{backend}-lit")
                assert d[backend]["source"] == sha(air / f"{i}-{backend}-air")
                assert d[backend]["rgba"] == sha(screen / f"{i}-{backend}-rgba")
            detail = {**row, "lit": s["total"], "lighting": a["lighting"], "air": a["air"],
                      "airHashes": [d[b]["source"] for b in ("gl","gpu")],
                      "rgba": [d[b]["rgba"] for b in ("gl","gpu")], "display":d["display"]}
            if 0 < i < 3:
                detail.update(delta=d["delta"], stale=d["stale"])
            poses.append(detail)
        for name in ("maps","lighting","airHashes","rgba"):
            assert poses[2][name] == poses[3][name]
        result.append(poses)
    return result

def verify(result):
    assert len(result)==2
    sky = read(Path(__file__).resolve().parent.parent / "2026-12-30-sun-sky" / "measures.json")["plane"]["atlas"]
    probes = read(Path(__file__).resolve().parent.parent / "2026-12-30-sun-probes" / "probes.json")
    shadows = read(Path(__file__).resolve().parent.parent / "2026-12-30-sun-depth" / "replay-results.json")["poses"]
    for size,poses in zip(["aligned","large"],result):
        assert len(poses)==4
        for i,row in enumerate(poses):
            assert row["frame"]==i and row["lit"]["n"]>0 and row["lit"]["controlOver"]>0
            assert row["lit"]["peak"] <= 1/1024 and row["air"]["peak"] <= 1/1024
            assert not row["display"]["over"] and row["display"]["peak"]<=1 and not row["display"]["alpha"]
            if 0 < i < 3:
                assert row["delta"]["peak"]<=2 and row["stale"]["over"]>100
            m=row["maps"]
            shadow=shadows[size][i]
            assert shadow["pass"] and shadow["controlDelta"] > 0 and not shadow["packedDelta"]
            assert m["directionalShadowMap[0]"] == {"native":shadow["native"], "rebuilt":shadow["gpu"]}
            assert m["envMap"] == {"native":sky["reference"],"rebuilt":sky["atlas"]}
            assert all(h["native"] == h["rebuilt"] for k,h in m.items() if k!="envMap")
            for key in ("slfMoments","slfPositions","slfCoefficients"):
                assert m[key]["native"]==probes["material"][key]["hash"]
        for name in ("maps","lighting","airHashes","rgba"):
            assert poses[2][name] == poses[3][name]
    unique=[r for poses in result for r in poses[:3]]
    print(sum(r["lit"]["n"] for r in unique),"covered.",sum(r["display"]["changed"] for r in unique),"changed.",
          max(r["display"]["peak"] for r in unique),"peak.",max(r["delta"]["peak"] for r in unique if "delta" in r),"motion.")

if __name__ == "__main__":
    if sys.argv[1] == "--check":
        verify(read(Path(sys.argv[2])))
    else:
        assert sys.argv[1] == "--measure"
        data=audit(Path(sys.argv[2]))
        verify(data)
        with Path(sys.argv[3]).open("x",encoding="utf-8") as f:
            json.dump(data,f,indent=2)
            f.write("\n")
