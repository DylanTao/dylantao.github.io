import csv,json
from pathlib import Path
p=Path(__file__).parent
data=json.loads((p/"evidence.json").read_text())
assert len(data["failed_wood"])==2 and data["checks"]==104
assert data["geometry"]["brass"]["object"]=="Cube690"
for a,b in [("dark","restore"),("lit","repeat")]:
    assert data["outputs"]["shader-"+a+".bin"]==data["outputs"]["shader-"+b+".bin"]
with (p/"metrics.csv").open() as f:
    rows={row["test"]:row for row in csv.DictReader(f)}
assert len(rows)==13
for key,row in rows.items():
    if key.startswith("wood"):
        assert int(row["over_1_1024"])==2 and float(row["peak"])>1/1024
    else:
        assert int(row["over_1_1024"])==0 and float(row["peak"])<=1/1024
for key in ["dark_new","lit_new"]:
    assert int(rows[key]["count"])==6 and int(rows[key]["different"])==0
for key in ["dark_together","lit_together"]:
    assert int(rows[key]["count"])==252
assert int(rows["brass"]["count"])==12
print("12 brass samples pass. Six new resolved pixels match exactly. Two prior wood misses remain.")
