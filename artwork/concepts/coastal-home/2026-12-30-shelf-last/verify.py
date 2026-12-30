"""Check archived findings, including the retained sample-level failures."""
import csv,json
from pathlib import Path
p=Path(__file__).parent
data=json.loads((p/"evidence.json").read_text())
wood=json.loads((p/"wood.json").read_text())
assert data["checks"]==104 and data["glass_response"]>=100
assert data["failed_wood"]==wood["failing"] and len(wood["failing"])==2
assert len(data["geometry"])==6 and len(data["inputs"])==5
for item in data["outputs"].values():
    for a,b in [("dark","restore"),("lit","repeat")]:
        assert item["shader-"+a+".bin"]==item["shader-"+b+".bin"]
assert data["outputs"]["sheen"]["shader-samples.bin"]==wood["tests"]["sheen"]["sha256"]
with (p/"metrics.csv").open() as f:
    rows={row["test"]:row for row in csv.DictReader(f)}
assert len(rows)==38
for k,r in rows.items():
    expect=2 if "_wood" in k else 3 if k.startswith("results_cloth") else 1 if k.startswith(("results_dark_","results_lit_")) and not k.endswith("prior") else 0
    assert int(r["over_1_1024"])==expect and (float(r["peak"])>1/1024)==bool(expect)
for key in ["sheen_dark_new","sheen_lit_new"]:
    assert int(rows[key]["count"])==7 and int(rows[key]["different"])==0
for key in ["sheen_dark_together","sheen_lit_together"]:
    assert int(rows[key]["count"])==259 and float(rows[key]["peak"])==1/1024
for k,count in [("rail",4),("door",12),("cloth",3)]:
    rays=json.loads((p/(k+"-bounds.json")).read_text())
    assert rays["cast"]==rays["hits"]==int(rows["sheen_"+k]["count"])==count
assert all(x["wood_over"]>=2 for x in wood["tests"].values())
assert wood["unexplained_peak_failed"]<1e-7 and wood["line_17"]["difference_fraction"]<.00012
print("259 resolved pixels pass with the lamp off and on. Two wood sample failures remain.")
