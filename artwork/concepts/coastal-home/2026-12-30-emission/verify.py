"""Audit controls and report the full-background gate independently."""
from pathlib import Path
import csv, json, sys
args=[k for k in sys.argv[1:] if k!='--strict']
root=Path(args[0]) if args else Path(__file__).parent
def read(k):
    return list(csv.DictReader((root/(k+'.csv')).open()))
m={r['test']:r for r in read("metrics")}
d={r['case']:r for r in read("rounding")}
b=json.loads((root/"evidence.json").read_text())
assert b["records"]==1718 and b['geometry']['captured'][0]>=b['geometry']['write'][0]
sets=read('inputs')
valid=[r for r in sets if not int(r["global"])]
assert len(valid)==104 and all(not int(r["changed"]) for r in valid)
assert sum(bool(int(r['changed'])) for r in sets if int(r["global"]))==3
assert {r["id"] for r in valid if r["run"]=="dark"}==set(map(str,range(7)))
for name in ("full_both","full_return","full_restored","full_after","dark_blackAgain"):
    assert int(m[name]["different"])==int(m[name+"_depth"]["different"])==0
assert not int(m["intervention_depth"]["different"])
for key in ['black','both']:
    for j in range(10):
        assert int(m[f"{key}_mip{j}"]["different"])==int(d[key+str(j)]["different"])==0
assert int(m["shelf_effect"]["above_1_1024"])>=100
for key in ["replayboth","replayblack","rebuiltboth","rebuiltblack","rear","rear_response"]:
    assert int(m[key]['samples'])==1718 and float(m[key]['max'])<=1/1024
assert int(m['nativewhole']['above_1_1024'])>0
assert int(d['coverage_channels']['different'])==int(d['outside_strip']['above_1_1024'])==0
assert int(d['coverage_wrong_y']['different'])>0
assert sum(int(r['misses']) for r in read('coverage'))==int(d['actual_upload']['above_1_1024'])
print("All 1,040 input checks, exposure controls, depth, glass colours and shelf responses passed.")
misses=int(d['actual_upload']['above_1_1024'])
print(misses,"background texels exceed 1/1024 after conversion to half precision.")
if misses and '--strict' in sys.argv:
    raise SystemExit("Full background reconstruction failed")
