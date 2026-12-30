"""Summarize local timings or verify the archived tables using just Python."""
from collections import defaultdict
import csv
from hashlib import sha256
import json
from math import ceil, gcd, isclose
from pathlib import Path
import statistics
import sys

cameras = ["approach0", "approach2", "approach7", "crossing0", "crossing16"]
schema = ("vertex", "index", "uniform", "storage", "environment", "shadow", "colour", "depth24plusTexels")
runs = [("forward", cameras), ("reverse", cameras[::-1])]
phases = ("adapterDevice", "pipeline", "setup", "submitDrain", "first")
def put(p, rows):
    with p.open("x", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def collect(root, dest):
    timings, samples = [], []
    for order, ids in [("pilot", cameras[:1]), *runs]:
        for camera in ids:
            run = root / order
            d = json.loads((run / (camera + ".json")).read_bytes())
            assert d["section"] == order and d["id"] == camera
            assert d["stamp"] and d["isolated"] and d["draws"] == 4 and d["triangles"] == 109795
            assert (d["batch"], d["warm"], d["iterations"]) == (16, 8, 64)
            assert digest(run / (camera + "-first.bin")) == d["reference"] == digest(run / (camera + "-last.bin"))
            record = dict(order=order, camera=camera, gpu=d["gpu"], chromium=d["chromium"])
            record.update({k: round(d["startup"][k], 6) for k in phases})
            record.update(d["resident"])
            record.update({k: d[k] for k in ("input", "shader", "reference")})
            record["first_sha"] = digest(run / (camera + "-first.bin"))
            record["last_sha"] = digest(run / (camera + "-last.bin"))
            timings.append(record)
            if order == "pilot":
                continue
            for idx, sample in enumerate(d["samples"]):
                duration = sample["passNS"]
                assert len(duration) == 16 and min(duration) >= 0 and sample["ns"] >= sum(duration)
                samples.append(dict(order=order, camera=camera, batch=idx, span_ns=sample["ns"],
                                    sum_ns=sum(duration), submit_ms=round(sample["wall"], 6)))
    put(dest / "runs.csv", timings)
    put(dest / "batches.csv", samples)

def stats(values):
    return [round(x, 6) for x in (statistics.median(values), sorted(values)[ceil(0.95 * len(values))-1])]

def read(root, file):
    with (root / file).open(encoding="utf-8") as f:
        return list(csv.DictReader(f))

def report(root):
    timings = read(root,"runs.csv")
    samples = read(root,"batches.csv")
    pilot = timings.pop(0)
    assert pilot["order"] == "pilot"
    print("Independent pilot, first ms",pilot["first"])
    for r in [pilot,*timings]:
        assert r["reference"] == r["first_sha"] == r["last_sha"]
    assert [(r["order"],r["camera"]) for r in timings] == [(order,c) for order,ids in runs for c in ids]
    assert len({(r["gpu"],r["chromium"],r["shader"]) for r in timings}) == 1
    assert len({tuple(r[k] for k in schema) for r in timings}) == 1
    assert len({r["input"] for r in timings}) == len({r["reference"] for r in timings}) == 5
    assert all(timings[0][k]==pilot[k] for k in ("shader","input","reference",*schema))
    assert [(s["order"],s["camera"]) for s in samples] == [(order,c) for order,ids in runs for c in ids for _ in range(64)]
    for camera in cameras:
        assert len({(r["input"],r["reference"]) for r in timings if r["camera"]==camera}) == 1
    by = defaultdict(list)
    for sample in samples:
        assert 0 < int(sample["sum_ns"]) <= int(sample["span_ns"]) and float(sample["submit_ms"]) > 0
        by[sample["order"],sample["camera"]].append(sample)
    assert len(by) == 10 and all([int(s["batch"]) for s in a] == list(range(64)) for a in by.values())
    def pair(rows):
        span = [int(s["span_ns"])/16e6 for s in rows]
        summed = [int(s["sum_ns"])/16e6 for s in rows]
        submit = [float(s["submit_ms"])/16 for s in rows]
        return stats(span),stats(summed),stats(submit)
    print("order, camera, setup, GPU span, GPU sum, synchronized (median, nearest-rank p95), ms")
    for r in timings:
        key = r["order"],r["camera"]
        assert isclose(float(r["first"]),sum(float(r[p]) for p in phases[:-1]),abs_tol=.00001)
        print(*key,r["first"], *pair(by[key]))
    for name, rows in (("forward",samples[:320]), ("reverse",samples[320:]), ("pooled",samples)):
        print(name,*pair(rows))
    for key in phases:
        vals=[float(r[key]) for r in timings]
        print(key, "min/median/max",min(vals),statistics.median(vals),max(vals))
    print("GPU span GCD in nanoseconds",gcd(*(int(s["span_ns"]) for s in samples)))
    print("requested bytes except depth",sum(int(timings[0][k]) for k in schema[:-1]),"depth texels",timings[0]["depth24plusTexels"])

if __name__ == "__main__":
    if len(sys.argv) == 2:
        root = Path.cwd()
        collect(Path(sys.argv[1]), root)
    else:
        root = Path(__file__).resolve().parent
    report(root)
