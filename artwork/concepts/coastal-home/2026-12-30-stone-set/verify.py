"""Check material ownership, the visible detail and every downstream handoff."""
from pathlib import Path
import sys
import json
import runpy

prior = runpy.run_path(str(Path(__file__).resolve().parent.parent / "2026-12-30-sun-source" / "verify.py"))
read = prior["read"]
sha = prior["sha"]

def summarize(source):
    views = prior["audit"](source)
    surfaces = []
    for n in (2,3):
        fields=read(source/f"geom{n}/score.json")
        light=read(source/f"join{n}/score.json")
        for i,f in enumerate(fields["frames"]):
            assert not f["failed"] and not f["omitted"] and f["triangles"]==208103
            r=light["reports"][i]
            for key,g in f["groups"].items():
                if not ("chalk limestone" in g["key"] or "warm cut stone" in g["key"]):
                    continue
                stat=r["objects"][key]
                assert stat["n"]==g["port"]==g["native"] and stat["key"]==g["key"]
                surfaces.append(dict(w=f["w"],i=i,triangles=g["triangles"],surface=stat))
    control=read(source/"detail"/"score.json")["reports"][0]
    hidden, = (obj for obj in control["objects"].values() if "chalk limestone.001" in obj["key"])
    assert hidden["n"] == 0
    d=source/"ridge"
    report=read(d/"score.json")
    row=report["reports"][0]
    assert not (report["failed"] or row["skyMismatch"] or row["idMismatch"])
    return {"occluded":hidden, "views": views,"surfaces": surfaces, "near": row, "images": [sha(d/(name+"-lit")) for name in ("0-gl","0-gpu")]}

def verify(d):
    assert d["occluded"]["n"]==0
    prior["verify"](d["views"])
    assert len(d["surfaces"])==24
    counts={}
    for row in d["surfaces"]:
        s=row["surface"]
        assert not s["over"] and s["peak"]<=1/1024 and s["n"]>0
        if row["i"]<3:
            counts[s["key"]]=counts.get(s["key"],0)+s["n"]
    assert len(counts)==3
    print(counts, sum(counts.values()))
    small, = (item for item in d["near"]["objects"].values() if "chalk limestone.001" in item["key"])
    print("Close view",small)
    assert small["n"]>100 and not small["over"] and not d["near"]["total"]["over"]
    assert d["near"]["total"]["peak"]<=1/1024

if __name__=="__main__":
    if sys.argv[1]=="--check":
        verify(read(Path(sys.argv[2])))
    else:
        assert sys.argv[1]=="--measure"
        data=summarize(Path(sys.argv[2]))
        verify(data)
        with Path(sys.argv[3]).open("x",encoding="utf-8") as file:
            json.dump(data,file,indent=2)
            file.write("\n")
