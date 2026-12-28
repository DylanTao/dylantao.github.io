"""Compare 1440x1000 study frames from the same run and validate their light keys."""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(sys.argv[1])
source = json.loads((root / "winter.json").read_bytes())
rectangles = {"books": (690, 95, 900, 390), "papers": (670, 580, 730, 601), "room": (0, 0, 1440, 1000)}


def decode(rgb):
    a = rgb / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4) @ np.array(
        [0.2126, 0.7152, 0.0722]
    )


def compare(original, trial):
    diff = np.abs(original.astype(int) - trial)
    a, b = decode(original), decode(trial)
    return {
        "Y": float(a.mean()),
        "change": float((b - a).mean()),
        "relative": float((b - a).mean() / a.mean()),
        "peak": int(diff.max()),
        "p99": float(np.percentile(diff, 99)),
        "mae": float(diff.mean()),
        "percentPixels": 100 * float((diff.max(axis=2) > 0).mean()),
    }


result = []
for season, date in [("win", "2026-12-10"), ("summer", "2026-06-21")]:
    log = root / (season + ".log")
    assert log.is_file(), log
    text = log.read_text(encoding="utf-8")
    assert "1260-repeat.png" in text, log
    assert not any(x in text for x in ["ERRORS", "ACTION FAILED", "PATCH NOT FOUND"])
    hits = {}
    for line in text.splitlines():
        if not line.startswith("PROOF "):
            continue
        _, minute, mode, s = line.split(" ", 3)
        value = json.loads(s)
        assert value["active"] == int(minute) and value["room"] == "study"
        ref = next(t for t in source["keys"] if date == t["date"] and t["minute"] == int(minute))
        if value["res"]["sun"] is not None:
            a, b = value["res"]["sun"]
            assert max(abs(x - y) for x, y in zip(a + b, ref["direction"] + ref["sun"])) < 1e-6, (
                a,
                b,
                ref,
            )
        else:
            assert max(ref["sun"]) == 0
        hits[(minute, mode)] = value
    assert len(hits) == 12
    for m in ["855", "975", "1260"]:
        images = {
            key: np.array(Image.open(root / (season + "-" + m + "-" + key + ".png")).convert("RGB"))
            for key in ["base", "zero", "seven", "repeat"]
        }
        for area, (x, y, X, Y) in rectangles.items():
            crop = {key: a[y:Y, x:X] for key, a in images.items()}
            entry = {"date": date, "minute": int(m), "area": area}
            for k in ["zero", "seven", "repeat"]:
                entry[k] = compare(crop["base"], crop[k])
            result.append(entry)
            print(
                season,
                m,
                area,
                *[
                    f"{entry[k]['relative'] * 100:+.4f}%/{entry[k]['peak']}"
                    for k in ["zero", "seven", "repeat"]
                ],
            )
(root / "pixels.json").write_text(json.dumps(result, indent=2) + "\n")
