"""Verify the archived outcome, including the rejected CPU approximation."""
import csv, json
from pathlib import Path
import sys

base=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent
data=json.loads((base/"evidence.json").read_text())
assert data["controls"]=={"scoped":104,"glass_values_changed":205,"full_pixels":64,"sample_count":638}
files=data["outputs"]
for variant in ["native","truncate","shader"]:
    assert files[variant+"-dark.bin"]==files[variant+"-restore.bin"]
    assert files[variant+"-lit.bin"]==files[variant+"-repeat.bin"]
    assert files[variant+"-dark.bin"]!=files[variant+"-lit.bin"]
for state in ["dark","lit"]:
    assert files["native-"+state+".bin"]==files["truncate-"+state+".bin"]
with (base/"score.csv").open() as f:
    scores={r["case"]:r for r in csv.DictReader(f)}
assert len(scores)==24
for name,row in scores.items():
    if name=="cpu_model_vs_shader_lit":
        assert int(row["above_1_1024"])==2 and float(row["peak"])==1/512
    else:
        assert int(row["above_1_1024"])==0 and float(row["peak"])<=1/1024
for variant in ["native","truncate","shader"]:
    for case in ["unlit","lit","response"]:
        row=scores[variant+"_"+case]
        assert int(row["values"])==64 and int(row["changed"])==0
assert int(scores["shader_unstored"]["values"])==638
assert int(scores["shader_truncated"]["changed"])==0
print("Recorded hardware passes verified. The CPU resolve still misses 2 of 64 lit pixels.")
