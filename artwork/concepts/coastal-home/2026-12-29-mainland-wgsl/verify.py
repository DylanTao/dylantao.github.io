"""Check the matched replays and report live page-load drift separately."""
import argparse
import csv
import os
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--collect", action="store_true", help="read fresh trials and save combined tables in WORK/tables")
parser.add_argument("--paired-only", action="store_true", help="evaluate matched-input accuracy independently of the live gate")
args = parser.parse_args()
root = Path(os.environ["WORK"]) if args.collect else None
directory = root/"tables" if args.collect else Path(__file__).resolve().parent
cases = ("afternoon","noon")
cameras = {"approach0","approach2","approach7","crossing0","crossing16"}
expected = {(c,str(i)) for c in cameras for i in range(4)}
if args.collect:
    directory.mkdir()
    run = os.environ["RUN"]
    for table,files in {
        "compare":{"render":run+"/compare.csv"},
        "groups":{"ownership":run+"/groups.csv"},
        "depth":{"identity":run+"/frozen.csv"},
        "waves":{"live":"water-test/waves.csv","paired":"water-paired/waves.csv",
                 "frozen":"frozen/water-test/waves.csv"}
    }.items():
        data=[]
        for case,src in zip(cases,(root,root/"solar")):
            for test,relative in files.items():
                with (src/relative).open(newline="") as f:
                    for r in csv.DictReader(f):
                        if test=="frozen" and r["family"]=="reference":
                            r["family"]="carved_control"
                        data.append({"light":case,"trial":test,**r})
        with (directory/(table+".csv")).open("w",newline="") as f:
            writer=csv.DictWriter(f,fieldnames=list(data[0]),lineterminator="\n")
            writer.writeheader()
            writer.writerows(data)

def select(table,**criteria):
    with (directory/(table+".csv")).open(newline="") as f:
        rows=[r for r in csv.DictReader(f) if r["light"]==case and all(r[k]==v for k,v in criteria.items())]
    assert {r["camera"] for r in rows}==cameras
    if table=="waves":
        assert len(rows)==20 and {(r["camera"],r["offset"]) for r in rows}==expected
    else:
        assert len(rows)==5
    return rows

def total(rows,col):
    return sum(int(r[col]) for r in rows)

live_fail=[]
for case in cases:
    print(case)
    for value in ("coverage","colour","albedo","normal","roughness","reference_material"):
        rows=select("compare",value=value)
        peak=max(float(r["peak"]) for r in rows)
        print(value,total(rows,"pixels"),total(rows,"any"),peak)
        assert peak <= (0 if value=="coverage" else 1/1024)
    for group in ("foundation","mainland","ceiling"):
        rows=select("groups",group=group)
        assert max(float(r["peak"]) for r in rows)<=1/1024
        if group=="foundation":
            assert total(rows,"unweathered_any")==0
        else:
            assert total(rows,"unweathered_any")>.95*total(rows,"covered")
        if group=="mainland":
            assert total(rows,"well_off_any")>0
    assert total(select("depth"),"sun_patch")== (5 if case=="noon" else 0)
    assert total(select("depth"),"depth_match") > 200000
    for trial in ("paired","frozen","live"):
        r=select("waves",trial=trial,family="material")
        print(trial,total(r,"covered"),total(r,"any"),total(r,"over2"))
        if trial=="live":
            for label in ("reference","material"):
                count=total(select("waves",trial=trial,family=label),"over2")
                if count:
                    live_fail.append((case,label,count))
        else:
            assert total(r,"over2")==0
        if trial!="paired":
            assert total(select("waves",trial=trial,family="repeat"),"any")==0
    # The all-rock control is held to the original high sensitivity threshold.
    assert total(select("waves",trial="frozen",family="control"),"over2")>100000
    assert total(select("waves",trial="frozen",family="carved_control"),"over2")>0
    assert total(select("waves",trial="paired",family="control"),"over2")>0

if live_fail:
    print("Between-load gate FAILED. Pixels differing by more than two codes",live_fail)
    if not args.paired_only:
        raise SystemExit(1)
print("Matched-input checks passed")
