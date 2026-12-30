"""Compare outdoor pass counts without treating a frozen shadow as a speedup."""

import csv
import json
import sys
from pathlib import Path

folder = Path(sys.argv[1])
with (folder / "outside.csv").open("w", newline="") as file:
    w = csv.writer(file, lineterminator="\n")
    w.writerow(
        [
            "run",
            "variant",
            "mode",
            "frames",
            "draws_per_frame",
            "shadow",
            "reflection",
            "fps",
            "median_gpu_ms",
            "median_submit_ms",
        ]
    )
    for name in ["compare", "same"]:
        report = json.loads((folder / (name + ".json")).read_text())
        runs = report["results"]
        assert report["abRef"] == "7cfcd0a74e"
        assert [r["variant"] for r in runs] == (
            ["base", "work"] if name == "compare" else ["base", "work", "work", "base"]
        )
        for i, run in enumerate(runs):
            assert not run.get("failed") and not run["errors"]
            data = [run["views"]["outside"]]
            if name == "compare":
                data.append(run["toggles"]["outside:shadowFrozen"])
            for t in data:
                frozen = t["name"].endswith(":shadowFrozen")
                shadow = t["drawsByPass"].get("2048x2048", 0)
                assert t["frames"] > 0 and t["drawsByPass"]["384x384"] > 0
                assert (shadow == 0) == (frozen and run["variant"] == "work")
                w.writerow(
                    [
                        name + str(i + 1),
                        run["variant"],
                        t["name"],
                        t["frames"],
                        t["drawsPerFrame"],
                        shadow,
                        t["drawsByPass"]["384x384"],
                        t["fps"],
                        t["gpuMs"]["median"],
                        t["submitMs"]["median"],
                    ]
                )
