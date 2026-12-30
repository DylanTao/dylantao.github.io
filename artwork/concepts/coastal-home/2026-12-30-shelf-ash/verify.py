"""Check summary, hashes, controls and preserved failures without a browser."""
import csv,json,sys
from pathlib import Path

base=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent
info=json.loads((base/"evidence.json").read_text())
assert info["scoped"]==104 and info["changed_glass"]>=100
assert info["bindings"]["color"]==[3,4,5121,True]
assert info["uniforms"]["envMapIntensity"]==1
assert len(info["failed_sample_xy_slot"])==2
assert len(set(tuple(p[:2]) for p in info["failed_sample_xy_slot"]))==1
for hashes in info["output_hashes"].values():
    assert hashes["shader-dark.bin"]==hashes["shader-restore.bin"]
    assert hashes["shader-lit.bin"]==hashes["shader-repeat.bin"]
    assert hashes["shader-lit.bin"]!=hashes["shader-dark.bin"]
with (base/'score.csv').open() as handle:
    rows={(x["mode"],x["test"]):x for x in csv.DictReader(handle)}
assert len(rows)==36
for mode in ["results","Coarse","Fine"]:
    for case,n in [("opal",638),("wood",367),("dark_prior",64),("lit_prior",64),("dark_new",182),("lit_new",182),("dark_together",246),("lit_together",246)]:
        assert int(rows[mode,case]["values"])==n
    for case in ["dark_prior","lit_prior","dark_alpha","lit_alpha"]:
        assert int(rows[mode,case]["different"])==0
    if mode=="Fine":
        assert int(rows[mode,"wood"]["over_1_1024"])==64
        continue
    for case in ["wood","stored_wood"]:
        assert int(rows[mode,case]["over_1_1024"])==2
        assert float(rows[mode,case]["peak"])>1/1024
    for case in ["opal","dark_new","lit_new","dark_together","lit_together","response"]:
        assert int(rows[mode,case]["over_1_1024"])==0
        assert float(rows[mode,case]["peak"])<=1/1024
print("246 resolved pixels pass in both states. Retained 2 wood sample misses and the fine-derivative rejection.")
