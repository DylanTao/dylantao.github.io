"""Verify the archived comparison, including raw half-word hashes against both controls."""
from pathlib import Path
import csv,json,sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent
meta=json.loads((root/"evidence.json").read_text())
assert meta["changed"]>=100 and meta["stableLevels"]==1040
rows={r["case"]:r for r in csv.DictReader((root/"metrics.csv").open())}
for mode in ["native","truncate"]:
    def check(tag):
        r=rows[mode+"_"+tag]
        assert int(r["pixels"])==(1718 if tag=="glass" else 230400)
        assert not int(r["over_1_1024"]) and 0<=float(r["peak"])<=1/1024
        if tag not in ("background","glass"):assert not int(r["different"])
    for tag in ["dark","lit","response","repeat","restore","background","previous_upload","glass"]:
        check(tag)
    for tag,ref in [("dark","dark"),("restore","dark"),("lit","lit"),("repeat","lit")]:
        assert meta["outputs"][mode+"-"+tag]==meta["references"][ref]
assert meta["outputs"]["native-glass"]==meta["outputs"]["truncate-glass"]
print("Both four-sample WebGPU resolves match exactly. Combined background and foreground transmission pass.")
