"""No browser. Locate errors on saved and independently captured GL shadows."""

from pathlib import Path
import json
import csv
import base64
import os
import numpy as np

root = Path(os.environ["WORK"]).resolve()
other = Path(os.environ["PRIOR"]).resolve()
rows = []
for state, lab in (("winter", root), ("spring", root / "solar")):
    for group, ids in (("approach", [0, 2, 7]), ("crossing", [0, 16])):
        raw = lab / ("raw-" + group) / "captures"
        swap = lab / ("swap-" + group) / "captures"
        for j, i in enumerate(ids):
            key = group + str(i)

            def meta(path):
                return json.loads((path / "frames.json").read_text())["data"][j]

            a, b = meta(raw), meta(swap)
            matrices = max(
                float(np.max(abs(np.asarray(a[part]) - np.asarray(b[part]))))
                for part in ("clip", "back", "eye", "proj")
            )
            z0, z1 = (np.fromfile(p / f"{i}.depth", "<f4") for p in [raw, swap])

            def image(path):
                return np.fromfile(path, "<f2").reshape(-1, 4).astype(float)

            actual = image(swap / f"{i}-first.hdr")
            saved = image(swap / f"{i}-reference.hdr")
            original = image(raw / f"{i}.hdr")
            target = image(lab / "f2" / f"{key}-0.bin")
            owner = image(lab / "f2" / f"{key}-1.bin")[:, 3]
            stored_z = np.fromfile(lab / "depth" / f"{key}-1.bin", "<f4").reshape(
                -1, 2
            )[:, 0]
            err = np.max(abs(actual - saved), axis=1)
            bad = err > 1 / 1024
            same_depth = np.abs(z0 - z1) <= 1 / 16777215
            selected_depth = np.abs(stored_z - z1) <= 1 / 16777215
            count = lambda m: np.count_nonzero(bad & m)
            row = [
                state,
                key,
                matrices,
                np.count_nonzero(~same_depth),
                int(bad.sum()),
                count(same_depth),
                count(selected_depth),
                count(np.all(original == saved, axis=1)),
                *[count(owner == k) for k in (1, 2, 3)],
            ]
            if state == "winter":
                old = json.loads(
                    (other / ("raw-" + group) / "captures" / f"{i}.json").read_text()
                )
                prior = (
                    np.frombuffer(base64.b64decode(old["images"][0]), "<f2")
                    .reshape(-1, 4)
                    .astype(float)
                )
                epsilon = np.max(abs(prior - actual), axis=1)
                current = json.loads((raw / f"{i}.json").read_text())
                out = []
                for x, y in zip(old["draws"], current["draws"][4:]):
                    assert all(
                        x[k] == y[k]
                        for k in (
                            "indices",
                            "position",
                            "normal",
                            "color",
                            "count",
                            "name",
                        )
                    )
                    for k in set(x["uniforms"]) & set(y["uniforms"]):
                        if x["uniforms"][k] != y["uniforms"][k]:
                            out.append(k)
                maps = [k for k in old["maps"] if old["maps"][k] != current["maps"][k]]
                row += [
                    count((owner == 1) & (epsilon < 1 / 1024)),
                    count((owner == 1) & (epsilon == 0)),
                    ",".join(sorted(set(out))),
                    ",".join(maps),
                ]
            rows.append(row)
            print(*row)
with (root / "locate.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(
        [
            "state",
            "camera",
            "matrix_peak",
            "depth_changed",
            "bad",
            "same_depth",
            "selected_depth",
            "original_equal",
            "foundation",
            "mainland",
            "ceiling",
            "prior_matches",
            "prior_exact",
            "uniform_differences",
            "texture_differences",
        ]
    )
    w.writerows(rows)
