"""Check the six free camera poses against fresh WebGL draws. Requires Python 3 and NumPy."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

LIT, Z = 1 / 1024, 1e-5
FILES = ("gl-lit", "gl-depth", "gpu-lit", "gpu-depth", "gpu-rgba")


def read_frame(native, gpu, i, n):
    arrays, hashes = {}, {}
    for tag in FILES:
        p = (native if tag.startswith("gl") else gpu) / f"{i}-{tag}"
        channels = 1 if tag.endswith("depth") else 4
        dtype = np.dtype("u1" if tag.endswith("rgba") else "<f4")
        if p.stat().st_size != n * channels * dtype.itemsize:
            raise ValueError(f"Unexpected byte length for {p}")
        a = np.fromfile(p, dtype)
        hashes[tag] = hashlib.sha256(a).hexdigest()
        arrays[tag] = a if channels == 1 else a.reshape(n, 4)
    return arrays, hashes


def count(mask):
    return int(np.count_nonzero(mask))


def compare(a, prev, w):
    # Compare every stored pixel, in the same raw orientation. No registration or crop.
    gl, gpu = a["gl-lit"], a["gpu-lit"]
    gz, wz = a["gl-depth"], a["gpu-depth"]
    ids, test = gl[:, 3], gpu[:, 3]
    covered = (ids != 0) | (test != 0)
    ownership, coverage = ids != test, (ids != 0) != (test != 0)
    invalid = ~np.isfinite(gl).all(axis=1) | ~np.isfinite(gpu).all(axis=1)
    for z in (gz, wz):
        invalid |= ~np.isfinite(z) | (z < 0) | (z > 1)
    for k in (ids, test):
        invalid |= (k < 0) | (k > 11) | (k != np.floor(k))
    # JS reference score uses double-precision subtraction on Float32 inputs.
    rgb = np.abs(np.subtract(gl[:, :3], gpu[:, :3], dtype=np.float64))
    z = np.abs(np.subtract(gz, wz, dtype=np.float64))
    rgb[invalid], z[invalid] = 0, 0
    high = rgb.max(axis=1)
    bad = coverage | ownership | (high > LIT) | (z > Z) | invalid
    row = dict(covered=count(ids), gpuCovered=count(test), coverageMismatch=count(coverage),
               idMismatch=count(ownership), invalid=count(invalid), failedPixels=count(bad),
               depthPeak=float(z.max()), depthOver=count(z > Z),
               litPeak=float(high.max()), litOver=count(high > LIT),
               litMAE=float(rgb.sum() / max(1, 3 * count(covered))))
    row["byId"] = np.bincount(ids[~invalid].astype(int), minlength=12)[1:].tolist()
    if row["failedPixels"]:
        examples = {int(high.argmax()), int(z.argmax()), *map(int, np.flatnonzero(bad)[:4])}
        row["examples"] = [dict(x=j % w, y=j // w, native=int(ids[j]), gpu=int(test[j]),
                                depth=float(z[j]), lit=float(high[j])) if not invalid[j]
                          else dict(x=j % w, y=j // w, invalid=True)
                          for j in sorted(examples) if bad[j]]
    if prev is not None:
        # A stale GPU frame must miss the new native view. The native reference is
        # scene-linear, so only display motion and repeatability are checked in RGBA8.
        stale = np.any(np.abs(np.subtract(gl[:, :3], prev["gpu-lit"][:, :3], dtype=np.float64)) > LIT, axis=1)
        changed = np.any(a["gpu-rgba"][:, :3] != prev["gpu-rgba"][:, :3], axis=1)
        row["motion"] = dict(displayChanged=count(changed), staleLitOver=count(stale),
                             nativeChanged=count(np.any(gl[:, :3] != prev["gl-lit"][:, :3], axis=1)),
                             gpuChanged=count(np.any(gpu[:, :3] != prev["gpu-lit"][:, :3], axis=1)))
    return row


def score(native, gpu):
    f = json.loads((native / "inputs.json").read_text(encoding="utf-8-sig"))["frames"]
    if len(f) != 7:
        raise ValueError("Expected anchor and six measured views")
    w, h = f[0]["w"], f[0]["h"]
    errors, rows, prev = [], [], None
    for i in range(1, 7):
        frame = f[i]
        draws = frame["draws"]
        if (frame["w"], frame["h"]) != (w, h) or frame["omitted"] or frame["seconds"] != 3:
            errors.append(f"frame {i} setup")
        if [d["id"] for d in draws] != list(range(1, 12)) or sum(d["count"] for d in draws) != 624309:
            errors.append(f"frame {i} geometry")
        arrays, hashes = read_frame(native, gpu, i, w*h)
        r = dict(i=i, pose=frame["pose"], hashes=hashes, **compare(arrays, prev, w))
        if r["failedPixels"] or not r["covered"]:
            errors.append(f"frame {i} comparison")
        if prev is not None and min(r["motion"].values()) <= 100:
            errors.append(f"frame {i} motion or stale control")
        prev = arrays
        rows.append(r)
    repeat = {key: rows[0]["hashes"][key] == rows[-1]["hashes"][key] for key in FILES}
    if not all(repeat.values()) or rows[0]["pose"] != rows[-1]["pose"]:
        errors.append("repeat 1 to 6")
    return dict(w=w, h=h, litLimit=LIT, depthLimit=Z, frames=rows, repeat=repeat, errors=errors, passed=not errors)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("native", type=Path)
    cli.add_argument("gpu", type=Path)
    cli.add_argument("out", nargs="?", type=Path)
    args = cli.parse_args()
    report = score(args.native, args.gpu)
    text = json.dumps(report, allow_nan=False, indent=2)
    if args.out:
        args.out.write_text(text+"\n", encoding="utf-8")
        print(json.dumps(dict(w=report["w"], passed=report["passed"], errors=report["errors"],
                              litPeak=max(x["litPeak"] for x in report["frames"]),
                              depthPeak=max(x["depthPeak"] for x in report["frames"]),
                              failedPixels=sum(x["failedPixels"] for x in report["frames"]))))
    else:
        print(text)
    raise SystemExit(0 if report["passed"] else 1)
